"""拓竹报文里的喷嘴、热端挂架、变轨器、AMS 接法和校准项，照 Bambu Studio 的解析规则。"""

from __future__ import annotations

from platerelay_daemon.adapters.bambu import device_parse as parse


def h2c_print() -> dict:
    """一份照 Studio 解析规则拼出来的 H2C 报文：左右工具头各一个热端，挂架 1、2、4 位有热端。"""
    return {
        "device": {
            "holder": {"stat": 0, "info2": 0b0_0000_1},  # 第 0 位已初始化，第 1–4 位挂架类型 0 = AB 挂架
            "nozzle": {
                "exist": (1 << 0) | (1 << 1) | (1 << 0x10) | (1 << 0x11) | (1 << 0x13),
                "state": 0,
                "tar_id": 0x11,
                "info": [
                    {"id": 0, "type": "HS01-0.4", "diameter": 0.4, "wear": 3, "stat": 0, "fila_id": "GFA00", "color_m": "FF0000FF"},
                    {"id": 1, "type": "HH00-0.6", "diameter": 0.6, "stat": 1},
                    {"id": 0x10, "addr_id": 0, "type": "HU05-0.4", "diameter": 0.4, "stat": 0},
                    {"id": 0x11, "addr_id": 1, "type": "HT01-0.4", "diameter": 0.4, "stat": 0},
                    {"id": 0x13, "addr_id": 3, "type": "HB01-0.8", "diameter": "0.8", "stat": 0},
                ],
            },
        },
        "aux": hex(1 << 29),
        "ams": {"ams": [
            {"id": "0", "info": "2003", "humidity_raw": "21", "temp": "26.1", "tray": [{"id": "0", "tray_info_idx": "GFA00", "setting_id": "GFSA00_02"}, {"id": "1"}]},
            {"id": "1", "info": hex((0 << 24) | (0xE << 8) | 3), "tray": []},
            {"id": "2", "info": hex((0x1 << 8) | 4), "tray": []},
        ]},
        "vt_tray": {"id": "254", "tray_info_idx": "GFL99"},
        "support_bed_leveling": 2,
        "support_flow_calibration": True,
        "support_auto_flow_calibration": True,
        "support_nozzle_offset_calibration": True,
    }


def test_type_code_gives_flow_material_and_diameter() -> None:
    assert parse.parse_type_code("HS01-0.4") == {"hotend": True, "flow": "STANDARD", "material": "HARDENED", "diameter": 0.4}
    assert parse.parse_type_code("HH00-0.6")["flow"] == "HIGH"
    assert parse.parse_type_code("HU05-0.4")["material"] == "TUNGSTEN_CARBIDE"
    assert parse.parse_type_code("HB01-0.4")["flow"] == "E3D_HIGH"
    # TPU285 在协议里没有对应值：不报流量，不猜
    assert "flow" not in parse.parse_type_code("HT01-0.4")
    # 切刀、激光等不是热端
    assert parse.parse_type_code("CA00-0.0") == {"hotend": False}
    assert parse.parse_type_code("hardened_steel") == {"hotend": True, "material": "HARDENED"}


def test_nozzles_number_extruders_like_the_slicer() -> None:
    nozzles = parse.parse_nozzles(h2c_print())
    # 打印机的 1 号（副挤出机）在左边，是切片的挤出机 1；0 号在右边，是挤出机 2
    assert [(nozzle.extruder, nozzle.diameter_mm, nozzle.flow) for nozzle in nozzles] == [(1, 0.6, "HIGH"), (2, 0.4, "STANDARD")]
    right = nozzles[1]
    assert (right.material, right.wear, right.reliable) == ("HARDENED", 3.0, True)
    assert (right.residue_preset_id, right.residue_colour) == ("GFA00", "#FF0000")
    assert nozzles[0].reliable is False  # stat 第 0 位为 1：打印机说这份信息不可靠


def test_old_firmware_reports_one_nozzle_at_the_top_level() -> None:
    nozzles = parse.parse_nozzles({"nozzle_type": "hardened_steel", "nozzle_diameter": "0.4"})
    assert [(nozzle.extruder, nozzle.diameter_mm, nozzle.flow, nozzle.material) for nozzle in nozzles] == [(1, 0.4, "STANDARD", "HARDENED")]


def test_rack_lists_every_position_including_empty_ones() -> None:
    rack = parse.parse_rack(h2c_print())
    assert rack is not None
    assert (rack.status, rack.calibrated, rack.reading) == ("IDLE", True, None)
    labels = [(hotend.label, hotend.place, hotend.extruder, hotend.empty) for hotend in rack.hotends]
    assert labels == [
        ("L", "TOOLHEAD", 1, False), ("R", "TOOLHEAD", 2, False),
        ("1", "RACK", 2, False), ("2", "RACK", 2, False), ("3", "RACK", 2, True),
        ("4", "RACK", 2, False), ("5", "RACK", 2, True), ("6", "RACK", 2, True),
    ]
    fourth = rack.hotends[5]
    assert (fourth.diameter_mm, fourth.flow, fourth.material) == (0.8, "E3D_HIGH", "HARDENED")


def test_rack_states_follow_the_printer() -> None:
    raw = h2c_print()
    raw["device"]["holder"]["stat"] = 9  # 正在取热端
    assert parse.parse_rack(raw).status == "MOVING"
    raw["device"]["holder"]["stat"] = 12
    raw["device"]["nozzle"]["state"] = 1 | (6 << 4) | (2 << 8)  # 在读，共 6 个，正在读第 3 个（从 0 数）
    rack = parse.parse_rack(raw)
    assert (rack.status, rack.reading) == ("READING", (3, 6))
    raw["device"]["holder"]["stat"] = -1
    raw["device"]["nozzle"]["state"] = 0
    assert parse.parse_rack(raw).status == "ERROR"  # 说不清在干什么：不能派单
    raw["device"]["holder"]["info2"] = 0
    assert parse.parse_rack(raw).calibrated is False


def test_printers_without_an_ab_rack_report_none() -> None:
    raw = h2c_print()
    raw["device"]["holder"]["info2"] = 1 << 1  # 直连挂架，暂不上报
    assert parse.parse_rack(raw) is None
    del raw["device"]["holder"]
    assert parse.parse_rack(raw) is None


def test_filament_switch_and_ams_extruders() -> None:
    raw = h2c_print()
    switch = parse.parse_filament_switch(raw)
    assert (switch.installed, switch.ready) == (True, False)  # 2 号单元没接在变轨器上
    units = {unit.unit: unit for unit in parse.parse_ams_units(raw)}
    assert units[0].extruders == (2,)  # info 第 8–11 位为 0：主挤出机，右边
    assert units[1].extruders == (1, 2)  # 0xE 且接在变轨器入口：两边都能送
    assert units[2].extruders == (1,)
    assert (units[0].kind, units[0].humidity_percent, units[0].temperature_c) == ("AMS_2_PRO", 21, 26.1)
    assert units[2].kind == "AMS_HT"

    raw["aux"] = "0"
    assert parse.parse_filament_switch(raw) == parse.FilamentSwitch(installed=False, ready=False)
    # 没装变轨器时 0xE 读不到绑定：不报，面板当作够不着
    assert {unit.unit: unit for unit in parse.parse_ams_units(raw)}[1].extruders == ()


def test_tray_preset_and_setting_ids() -> None:
    ids = parse.parse_tray_ids(h2c_print())
    assert ids[(0, 0)] == ("GFA00", "GFSA00_02")
    assert (0, 1) not in ids
    assert ids[(-1, 0)] == ("GFL99", None)


def test_print_options_follow_the_printer_support_flags() -> None:
    assert parse.parse_print_options(h2c_print()) == {
        "bedLeveling": ("AUTO", "ON", "OFF"),
        "flowCalibration": ("AUTO", "ON", "OFF"),
        "nozzleOffsetCalibration": ("AUTO", "ON", "OFF"),
    }
    assert parse.parse_print_options({"support_bed_leveling": 1, "fun": hex(1 << 7)}) == {
        "bedLeveling": ("ON", "OFF"),
        "flowCalibration": ("ON", "OFF"),
    }
    assert parse.parse_print_options({"support_bed_leveling": 0, "fun": "0"}) == {}
