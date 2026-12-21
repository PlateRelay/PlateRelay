import { Ajv2020, type ErrorObject, type ValidateFunction } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";
import { openapiDocument } from "../generated/openapi-document.js";
import { operations, type OperationId } from "../generated/operations.js";

export { openapiDocument, operations, type OperationId };

/** 一条校验错误：哪个字段、违反了什么。 */
export interface ContractIssue {
  path: string;
  code: string;
  params: Record<string, unknown>;
}

export type ContractResult = { ok: true } | { ok: false; issues: ContractIssue[] };

const DOCUMENT_ID = "https://platerelay.dev/schema/openapi";

// ajv-formats 是 CommonJS 包，默认导出在不同的模块解析方式下位置不一样。
const addFormats = ((addFormatsModule as unknown as { default?: unknown }).default ?? addFormatsModule) as (ajv: Ajv2020) => unknown;

let ajv: Ajv2020 | undefined;
const bodyValidators = new Map<OperationId, ValidateFunction | null>();

function getAjv(): Ajv2020 {
  if (!ajv) {
    // 契约里有接口文档自己的关键字（如 x-requires），所以不开严格模式。
    ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    ajv.addSchema(openapiDocument, DOCUMENT_ID);
  }
  return ajv;
}

function pointerSegment(value: string): string {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}

export function toIssues(errors: ErrorObject[] | null | undefined): ContractIssue[] {
  return (errors ?? []).map((error) => ({
    path: error.instancePath,
    code: error.keyword,
    params: error.params as Record<string, unknown>,
  }));
}

/**
 * 按契约校验一个接口的 JSON 请求体。没有 JSON 请求体的接口一律通过。
 * 只管结构；业务规则（状态、权限、限额）不在这里。
 */
export function validateRequestBody(operationId: OperationId, body: unknown): ContractResult {
  let validate = bodyValidators.get(operationId);
  if (validate === undefined) {
    const operation = operations[operationId];
    validate = operation.hasJsonBody
      ? getAjv().compile({
          $ref: `${DOCUMENT_ID}#/paths/${pointerSegment(operation.path)}/${operation.method.toLowerCase()}/requestBody/content/application~1json/schema`,
        })
      : null;
    bodyValidators.set(operationId, validate);
  }
  if (!validate || validate(body)) return { ok: true };
  return { ok: false, issues: toIssues(validate.errors) };
}

let paramAjv: Ajv2020 | undefined;
const paramValidators = new Map<OperationId, { path: ValidateFunction; query: ValidateFunction }>();

/* 路径和查询参数在 URL 里都是字符串，按契约的类型转换后再校验；同名查询参数出现一次也当数组。 */
function getParamAjv(): Ajv2020 {
  if (!paramAjv) {
    paramAjv = new Ajv2020({ strict: false, allErrors: true, coerceTypes: "array" });
    addFormats(paramAjv);
    paramAjv.addSchema(openapiDocument, DOCUMENT_ID);
  }
  return paramAjv;
}

type ParameterNode = { $ref?: string; name?: string; in?: string; required?: boolean };

function resolvePointer(pointer: string): unknown {
  return pointer
    .replace(/^#\//, "")
    .split("/")
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part.replaceAll("~1", "/").replaceAll("~0", "~")], openapiDocument);
}

function paramSchemas(operationId: OperationId) {
  const operation = operations[operationId];
  const pathItem = `#/paths/${pointerSegment(operation.path)}`;
  const doc = openapiDocument as { paths: Record<string, Record<string, { parameters?: ParameterNode[] } | ParameterNode[]>> };
  const item = doc.paths[operation.path] ?? {};
  const lists: [string, ParameterNode[]][] = [
    [`${pathItem}/parameters`, (item.parameters as ParameterNode[] | undefined) ?? []],
    [`${pathItem}/${operation.method.toLowerCase()}/parameters`, (item[operation.method.toLowerCase()] as { parameters?: ParameterNode[] } | undefined)?.parameters ?? []],
  ];
  const out = { path: { type: "object", properties: {} as Record<string, unknown>, required: [] as string[] }, query: { type: "object", properties: {} as Record<string, unknown>, required: [] as string[] } };
  for (const [base, list] of lists) {
    list.forEach((raw, i) => {
      const pointer = raw.$ref ?? `${base}/${i}`;
      const p = (raw.$ref ? resolvePointer(raw.$ref) : raw) as ParameterNode;
      if (p.in !== "path" && p.in !== "query") return;
      const target = out[p.in];
      target.properties[p.name!] = { $ref: `${DOCUMENT_ID}${pointer}/schema` };
      if (p.required || p.in === "path") target.required.push(p.name!);
    });
  }
  return out;
}

/**
 * 按契约校验一个接口的路径参数和查询参数。通过时会把值就地转成契约里的类型（数字、布尔、数组）。
 * 未在契约里声明的查询参数不管。
 */
export function validateRequestParams(operationId: OperationId, params: Record<string, unknown>, query: Record<string, unknown>): { ok: true } | { ok: false; in: "path" | "query"; issues: ContractIssue[] } {
  let v = paramValidators.get(operationId);
  if (!v) {
    const schemas = paramSchemas(operationId);
    v = { path: getParamAjv().compile(schemas.path), query: getParamAjv().compile(schemas.query) };
    paramValidators.set(operationId, v);
  }
  if (!v.path(params)) return { ok: false, in: "path", issues: toIssues(v.path.errors) };
  if (!v.query(query)) return { ok: false, in: "query", issues: toIssues(v.query.errors) };
  return { ok: true };
}

const responseValidators = new Map<string, ValidateFunction | null>();

/**
 * 按契约校验一个接口的响应体：按状态码找响应（没有就用 default），再按内容类型取 schema。
 * 契约没给这个状态码和内容类型声明 schema 时一律通过（重定向、图片、事件流、204）。
 * 给测试和调试用，确认服务端的回答和契约对得上。
 */
export function validateResponseBody(operationId: OperationId, status: number, contentType: string, body: unknown): ContractResult {
  const operation = operations[operationId];
  const responses = (openapiDocument as { paths: Record<string, Record<string, { responses?: Record<string, unknown> }>> }).paths[operation.path]?.[operation.method.toLowerCase()]?.responses ?? {};
  const code = String(status) in responses ? String(status) : "default";
  const type = contentType.split(";")[0].trim();
  const key = `${operationId} ${code} ${type}`;
  let validate = responseValidators.get(key);
  if (validate === undefined) {
    const response = responses[code] as { $ref?: string; content?: Record<string, unknown> } | undefined;
    const base = response?.$ref ? response.$ref.replace(/^#/, "") : `/paths/${pointerSegment(operation.path)}/${operation.method.toLowerCase()}/responses/${code}`;
    const resolved = response?.$ref
      ? (response.$ref
          .replace(/^#\//, "")
          .split("/")
          .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part.replaceAll("~1", "/").replaceAll("~0", "~")], openapiDocument) as { content?: Record<string, unknown> } | undefined)
      : response;
    validate = resolved?.content?.[type] ? getAjv().compile({ $ref: `${DOCUMENT_ID}#${base}/content/${pointerSegment(type)}/schema` }) : null;
    responseValidators.set(key, validate);
  }
  if (!validate || validate(body)) return { ok: true };
  return { ok: false, issues: toIssues(validate.errors) };
}
