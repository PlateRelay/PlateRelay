# 内置的 pybambu

`pybambu/` 取自 [ha-bambulab](https://github.com/greghesp/ha-bambulab) 的
`custom_components/bambu_lab/pybambu/`，许可证为 MIT，原文见 [pybambu/LICENSE](pybambu/LICENSE)。

| 项 | 值 |
| --- | --- |
| 上游仓库 | https://github.com/greghesp/ha-bambulab |
| 上游 commit | `dfb704542749f231c20342ff5c458dada1d65335`（2026-12-18） |
| 本地改动 | 只有一处语法改写：上游按 Python 3.14 的写法 `except A, B:` 捕获多个异常，3.12、3.13 不认，改成 `except (A, B):`，行为不变。见下文升级步骤里的 `sed` |

PyPI 上的 `pybambu` 包最后一次发布是 2024-01，已经跟不上 ha-bambulab，所以按 commit 内置。

## 规则

- 不在 `pybambu/` 里直接改代码。要改行为，在外面包一层（如 `../read_only.py`），这样升级时整目录替换即可。
- 确实要改上游代码时，把改动列进上表的“本地改动”，并保留 MIT 许可证原文。

## 升级

```sh
git clone https://github.com/greghesp/ha-bambulab.git /tmp/ha-bambulab
rm -rf pybambu && cp -r /tmp/ha-bambulab/custom_components/bambu_lab/pybambu pybambu
cp /tmp/ha-bambulab/LICENSE pybambu/LICENSE
# 守护进程最低支持 Python 3.12：把 3.14 才认的 `except A, B:` 改成带括号的写法
find pybambu -name '*.py' -exec sed -i -E 's/^(\s*)except ([A-Za-z_][A-Za-z0-9_.]*(, [A-Za-z_][A-Za-z0-9_.]*)+):/\1except (\2):/' {} +
```

然后更新上表的 commit，用最低支持的 Python 跑 `daemon/` 下的测试（`uv run --python 3.12 pytest`）。`../read_only.py` 覆盖了上游 `BambuClient` 的 `on_message`、`_on_disconnect`、`publish`、`ftp_connection`，升级时要对一下这几个方法的签名和实现有没有变。
