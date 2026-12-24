"""这个 daemon 认得哪些机型。

先看适配器自带的机型数据，再叠上本机覆盖文件 model-overrides.toml（不升级就能修正数据或加新机型）：

    [sim.N6]
    skipParts = false

    [sim.N9]
    modelName = "New printer"

两处都没有的机型就是不支持的机型。覆盖文件在 daemon 启动时读一次。
"""

from __future__ import annotations

import tomllib
from collections.abc import Mapping
from pathlib import Path

from platerelay_daemon.adapter_api import Adapter, ModelDescription, parse_model
from platerelay_daemon.log import DAEMON, Log

LOG = Log(DAEMON)

OVERRIDES_FILE = "model-overrides.toml"


class ModelCatalog:
    def __init__(self, adapters: Mapping[str, type[Adapter]], overrides_path: Path) -> None:
        self._models = {
            brand: {model.model_id: model for model in adapter.models()} for brand, adapter in adapters.items()
        }
        try:
            changed = self._read_overrides(overrides_path)
        except FileNotFoundError:
            return
        except (OSError, ValueError) as error:
            # 写错一处就整份不用，不让 daemon 带着一半的覆盖跑
            LOG.error("model overrides not used, the file has a mistake", file=overrides_path, error=error)
            return
        for brand, models in changed.items():
            self._models[brand].update(models)
            LOG.info("model overrides applied", brand=brand, models=",".join(sorted(models)))

    def _read_overrides(self, path: Path) -> dict[str, dict[str, ModelDescription]]:
        raw = tomllib.loads(path.read_text(encoding="utf-8"))
        changed: dict[str, dict[str, ModelDescription]] = {}
        for brand, models in raw.items():
            if brand not in self._models:
                raise ValueError(f"no adapter for brand {brand}")
            if not isinstance(models, dict):
                raise ValueError(f"{brand}: must be a table")
            known = self._models[brand]
            changed[brand] = {model_id: parse_model(model_id, item, known.get(model_id)) for model_id, item in models.items()}
        return changed

    def models(self, brand: str) -> tuple[ModelDescription, ...]:
        return tuple(self._models.get(brand, {}).values())

    def find(self, brand: str, model_id: str) -> ModelDescription | None:
        """不支持的机型返回 None。"""
        return self._models.get(brand, {}).get(model_id)
