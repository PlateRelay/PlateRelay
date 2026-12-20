import type { components, operations } from "@platerelay/shared/api";
import type { OperationId } from "@platerelay/shared/contract/http";

/** Every named schema of the API contract. */
export type Schemas = components["schemas"];

type Op<Id extends OperationId> = operations[Id];
type JsonOf<T> = T extends { content: { "application/json": infer J } } ? J : never;
type SuccessKey<R> = Extract<keyof R, 200 | 201 | 202>;

/** The JSON request body an operation takes. */
export type BodyOf<Id extends OperationId> = Op<Id> extends { requestBody?: infer B } ? NonNullable<JsonOf<NonNullable<B>>> : never;

type FormOf<T> = T extends { content: { "multipart/form-data": infer F } } ? F : never;

/** The text fields of a multipart request body; files arrive separately through the upload interceptor. */
export type FormFieldsOf<Id extends OperationId> = Op<Id> extends { requestBody?: infer B } ? Partial<{ [K in keyof FormOf<NonNullable<B>>]: string }> : never;

/** Query parameters of an operation, as the contract declares them (all optional on the wire). */
export type QueryOf<Id extends OperationId> = Op<Id> extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;

/**
 * What a handler must answer with: the JSON body of the operation's success response. Operations
 * that answer with something other than JSON (a redirect, a picture, an event stream, 204) write
 * the response themselves and return nothing.
 */
export type ReplyOf<Id extends OperationId> = [JsonOf<Op<Id>["responses"][SuccessKey<Op<Id>["responses"]>]>] extends [never] ? void : JsonOf<Op<Id>["responses"][SuccessKey<Op<Id>["responses"]>]>;
