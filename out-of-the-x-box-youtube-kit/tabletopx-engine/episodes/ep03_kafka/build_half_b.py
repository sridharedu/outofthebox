"""Build EP03 Apache Kafka 4.0.0 — Half B (Chunks ch09..ch16, Stickers 141..300).

Generates episodes/ep03_kafka/episode_kafka_ch09.json .. episode_kafka_ch16.json
directly at the top level of episodes/ep03_kafka/ so studio.py / preview.html
discovers all 16 EP03 chapters automatically.

Every beat timestamp is aligned to 0.1s speech pauses verified via silencedetect
and direct WAV ear-checking of kafka_ch09.wav .. kafka_ch16.wav.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ENG_EP = Path(__file__).resolve().parent
PROJECT_ROOT = ENG_EP.parents[1]
STICKERS_HD_DIR = ENG_EP / "media" / "stickers_hd"

FPS = 30
X_CENTERS = [1050, 3050, 5050, 7050]
Y_CENTERS = [650, 1850, 3050, 4250, 5450, 6650]

STICKER_ENTER_STYLES = [
    "feather_drop",
    "map_unfold",
    "popup_hinge",
    "slide_in",
    "unroll",
    "tape_down",
    "paper_riffle",
    "pin_anchor",
]

STICKER_EXIT_STYLES = [
    "page_peel",
    "fold_away",
    "desk_sweep",
    "redact_wipe_out",
    "stack_tuck",
    "slide_out",
    "fade",
]

CARD_ENTER_STYLES = [
    "stamp",
    "popup_hinge",
    "map_unfold",
    "tear_extract",
    "slide_in",
    "tape_down",
    "unroll",
    "paper_riffle",
    "pin_anchor",
    "ticker_feed",
]

CARD_EXIT_STYLES = [
    "desk_sweep",
    "redact_wipe_out",
    "fold_away",
    "slide_out",
    "stack_tuck",
    "fade",
]

PAN_EASES = [
    ("whip_pan", None),
    ("curved_arc_pan", -60),
    ("dolly_reveal", None),
    ("tabletop_glide", None),
    ("curved_arc_pan", 60),
    ("rack_focus_glide", None),
]

STICKER_SFXS = ["page_flip", "card_thud", "paper_slap"]
CARD_SFXS = ["stamp_hit", "switch_click", "tape_rip", "mouse_click", "coin_clink"]

# Exact original PNG dimensions (w, h) from source pack for stickers 141..300
STICKER_SIZES: dict[str, tuple[int, int]] = {
    "141_1_lane_1_chef.png": (295, 296),
    "142_4_lanes_3_chefs.png": (295, 287),
    "143_2x_load_on_chef_1.png": (302, 297),
    "144_4_lanes_4_chefs.png": (295, 298),
    "145_5th_idle_chef.png": (313, 312),
    "146_classic_freeze.png": (312, 312),
    "147_kip_848_no_freeze.png": (313, 312),
    "148_target_assignment.png": (313, 311),
    "149_assignor_patterns.png": (312, 311),
    "150_heartbeat_vs_poll.png": (313, 311),
    "151_heartbeat_timeout.png": (313, 307),
    "152_poll_stall_evict.png": (312, 307),
    "153_poll_budget_rule.png": (313, 307),
    "154_rebalance_storm.png": (314, 314),
    "155_static_member_id.png": (314, 314),
    "156_group_epoch_fence.png": (314, 314),
    "157_follower_fetch.png": (314, 314),
    "158_share_groups.png": (314, 314),
    "159_poison_pill_block.png": (314, 290),
    "160_dlt_escape_hatch.png": (314, 313),
    "161_3_delivery_modes.png": (314, 313),
    "162_atomic_multi_lane.png": (314, 313),
    "163_transactional_id.png": (308, 304),
    "164_tx_coordinator.png": (308, 306),
    "165_zombie_tx_fenced.png": (308, 309),
    "166_5_step_tx_flow.png": (308, 301),
    "167_commit_markers.png": (309, 311),
    "168_read_uncommitted.png": (308, 309),
    "169_read_committed.png": (308, 310),
    "170_lso_stall_trap.png": (309, 308),
    "171_tx_timeout_abort.png": (308, 274),
    "172_consume_xform_produce.png": (322, 298),
    "173_eos_2pc_overhead.png": (322, 298),
    "174_sql_db_boundary.png": (323, 281),
    "175_outbox_pattern.png": (323, 293),
    "176_idempotent_db_upsert.png": (322, 306),
    "177_aborted_in_log.png": (323, 266),
    "178_tx_recovery.png": (297, 301),
    "179_eos_full_shield.png": (327, 281),
    "180_zero_loss_zero_dup.png": (323, 310),
    "181_schema_mismatch.png": (300, 288),
    "182_schema_registry.png": (292, 284),
    "183_5_byte_wire_frame.png": (311, 198),
    "184_avro_protobuf_json.png": (318, 255),
    "185_75_smaller_bytes.png": (317, 293),
    "186_subject_strategies.png": (317, 292),
    "187_multi_type_topic.png": (307, 258),
    "188_backward_compat.png": (310, 272),
    "189_forward_compat.png": (308, 272),
    "190_full_compatibility.png": (315, 300),
    "191_transitive_check.png": (316, 316),
    "192_409_conflict_block.png": (316, 316),
    "193_upgrade_order.png": (315, 317),
    "194_ci_cd_schema_gate.png": (316, 319),
    "195_specific_vs_generic.png": (317, 317),
    "196_logical_types.png": (315, 315),
    "197_shared_references.png": (316, 315),
    "198_pii_data_rules.png": (316, 316),
    "199_migration_rule.png": (320, 284),
    "200_evolution_matrix.png": (322, 316),
    "201_kafka_connect.png": (318, 325),
    "202_source_connector.png": (322, 287),
    "203_sink_connector.png": (323, 307),
    "204_connector_tasks.png": (320, 330),
    "205_distributed_workers.png": (327, 325),
    "206_connect_internal_logs.png": (332, 323),
    "207_converter_bridge.png": (321, 271),
    "208_inline_smts.png": (303, 306),
    "209_smt_mask_drop.png": (304, 308),
    "210_smt_date_router.png": (304, 308),
    "211_smt_unwrap_stamp.png": (304, 306),
    "212_jdbc_query_poll.png": (304, 307),
    "213_debezium_wal_cdc.png": (305, 308),
    "214_cdc_before_after.png": (305, 306),
    "215_s3_parquet_sink.png": (304, 306),
    "216_connect_dlq.png": (304, 275),
    "217_dlq_trace_headers.png": (296, 285),
    "218_sink_upsert_key.png": (298, 245),
    "219_connect_rest_api.png": (284, 284),
    "220_task_rebalance.png": (282, 255),
    "221_streams_library.png": (289, 283),
    "222_topology_dag.png": (275, 284),
    "223_kstream_events.png": (301, 247),
    "224_ktable_state.png": (285, 213),
    "225_globalktable.png": (280, 254),
    "226_stream_table_dual.png": (317, 308),
    "227_stateless_ops.png": (320, 307),
    "228_stateful_ops.png": (287, 307),
    "229_rocksdb_store.png": (307, 314),
    "230_changelog_topic.png": (306, 314),
    "231_standby_replica.png": (308, 310),
    "232_repartition_topic.png": (314, 296),
    "233_co_partitioning.png": (299, 313),
    "234_event_vs_proc_time.png": (323, 301),
    "235_tumbling_window.png": (309, 229),
    "236_hopping_window.png": (304, 273),
    "237_session_window.png": (306, 275),
    "238_grace_suppress.png": (311, 304),
    "239_interactive_query.png": (314, 302),
    "240_punctuate_timer.png": (295, 307),
    "241_3_security_locks.png": (290, 310),
    "242_tls_encryption.png": (317, 277),
    "243_mtls_handshake.png": (318, 278),
    "244_sasl_scram_auth.png": (321, 319),
    "245_oauthbearer_jwt.png": (322, 319),
    "246_sasl_ssl_port.png": (321, 319),
    "247_acl_permissions.png": (321, 327),
    "248_least_privilege.png": (322, 327),
    "249_broker_to_broker_tls.png": (323, 327),
    "250_payload_encryption.png": (321, 330),
    "251_region_outage_dr.png": (324, 330),
    "252_mirrormaker_2.png": (325, 330),
    "253_active_passive_dr.png": (305, 304),
    "254_active_active_geo.png": (305, 304),
    "255_offset_drift_trap.png": (305, 303),
    "256_offset_translation.png": (314, 288),
    "257_cluster_linking.png": (305, 260),
    "258_jmx_prometheus.png": (304, 274),
    "259_alert_urp_0.png": (298, 280),
    "260_alert_offline_0.png": (305, 286),
    "261_alert_controller.png": (310, 286),
    "262_alert_io_saturated.png": (314, 313),
    "263_broker_thread_pools.png": (314, 313),
    "264_healthy_vs_stuck_lag.png": (314, 276),
    "265_drill_poll_storm.png": (314, 313),
    "266_drill_idle_scale.png": (314, 313),
    "267_drill_acks_1_loss.png": (314, 313),
    "268_drill_replay_storm.png": (314, 313),
    "269_drill_hot_key_fix.png": (314, 313),
    "270_drill_lso_unblock.png": (314, 313),
    "271_drill_poison_dlt.png": (315, 315),
    "272_drill_zombie_block.png": (320, 315),
    "273_drill_2_az_outage.png": (315, 315),
    "274_drill_offset_reset.png": (315, 317),
    "275_partition_sizing.png": (320, 317),
    "276_disk_sizing.png": (315, 317),
    "277_ram_cache_sizing.png": (315, 315),
    "278_no_random_queries.png": (320, 315),
    "279_no_giant_blobs.png": (315, 315),
    "280_no_over_sharding.png": (315, 315),
    "281_no_infinite_retry.png": (321, 315),
    "282_kafka_vs_rabbitmq.png": (317, 314),
    "283_kafka_vs_sqs.png": (315, 319),
    "284_kafka_vs_pulsar.png": (325, 321),
    "285_admin_client.png": (280, 322),
    "286_rolling_upgrade.png": (315, 291),
    "287_disk_full_rescue.png": (325, 321),
    "288_4_step_triage.png": (289, 321),
    "289_the_4_epochs.png": (318, 219),
    "290_3_offset_pointers.png": (326, 218),
    "291_producer_presets.png": (321, 222),
    "292_consumer_presets.png": (319, 200),
    "293_broker_presets.png": (314, 262),
    "294_quickbite_complete.png": (322, 229),
    "295_25ms_end_to_end.png": (327, 215),
    "296_kafka_4_0_ready.png": (316, 242),
    "297_10_invariants.png": (309, 227),
    "298_1m_events_sec.png": (398, 445),
    "299_zero_loss_scorecard.png": (458, 430),
    "300_kafka_4_0_mastered.png": (362, 446),
}


def fit_sticker(orig_w: int, orig_h: int) -> tuple[int, int]:
    scale = min(940.0 / orig_w, 922.0 / orig_h)
    return int(round(orig_w * scale)), int(round(orig_h * scale))


def serpentine_coords(count: int) -> list[tuple[int, int]]:
    coords: list[tuple[int, int]] = []
    for idx in range(count):
        row = idx // 4
        col = idx % 4
        if row % 2 == 1:
            col = 3 - col
        coords.append((X_CENTERS[col], Y_CENTERS[row]))
    return coords


def build_station_card(
    station_idx: int,
    t_start: float,
    t_end: float,
    is_final: bool,
    card_spec: dict[str, Any],
    cx: int,
    cy: int,
    enter_style: str,
    exit_style: str,
    sfx: str,
) -> dict[str, Any]:
    dur = t_end - t_start
    exit_at = None if is_final else round(t_end - 0.55, 2)
    enter_at = round(t_start + min(1.30, max(0.75, dur * 0.25)), 2)
    if exit_at is not None:
        max_dur = max(0.45, (exit_at - 0.30) - enter_at)
        enter_dur = round(min(1.15, max_dur), 2)
    else:
        enter_dur = 1.1

    card_type = card_spec["type"]
    props = dict(card_spec["props"])
    height = int(card_spec.get("height", 430))

    # Special timing fixups for time-sensitive plugins (chapter-relative keys)
    if card_type == "stat_odometer_counter":
        v0 = props.pop("_v0", 0)
        v1 = props.pop("_v1", 100)
        t0 = round(enter_at + 0.15, 2)
        t1 = round(min((exit_at - 0.25) if exit_at is not None else (enter_at + 2.0), enter_at + 1.85), 2)
        props["keys"] = [{"t": t0, "value": v0}, {"t": t1, "value": v1}]
    elif card_type == "redacted_file_reveal":
        avail = ((exit_at - 0.6) - enter_at) if exit_at is not None else 2.0
        props["reveal_at"] = round(min(0.75, max(0.25, avail * 0.4)), 2)

    item: dict[str, Any] = {
        "id": f"s{station_idx:03d}_card",
        "type": card_type,
        **props,
        "x": cx + 485,
        "y": cy,
        "width": 810,
        "height": height,
        "rest_rotate": 0.6 if station_idx % 2 == 0 else -0.6,
        "z_index": 26 + (station_idx % 3),
        "enter_at": enter_at,
        "enter": {"style": enter_style, "duration": enter_dur},
        "sfx": sfx,
    }
    if exit_at is not None:
        item["exit_at"] = exit_at
        item["exit"] = {"style": exit_style, "duration": 0.45}
    return item


def ch_data() -> list[dict[str, Any]]:
    """Return full declarative specification for ch09..ch16 (stickers 141..300)."""
    return [
        # =====================================================================
        # CH09: Consumer Groups, KIP-848, Share Groups & DLT (141..160)
        # =====================================================================
        {
            "id": "ch09",
            "filename": "episode_kafka_ch09.json",
            "title": "Consumer Groups, KIP-848 & DLT Escape Hatch",
            "mood": "analytical",
            "dur": 117.4,
            "stations": [
                ("141_1_lane_1_chef.png", 0.0, 9.5, {
                    "type": "kinetic_title_stamp", "height": 390,
                    "props": {"chapter_num": "CH 09 · CONSUMER GROUPS", "headline": "1 LANE = 1 CHEF", "highlight_x": "STRICT", "subtitle": "Inside one group, only one consumer reads each partition.", "accent": "#E11D2E"},
                    "ann": {"shape": "circle", "label": "1:1 LOCK"}
                }),
                ("142_4_lanes_3_chefs.png", 9.5, 17.3, {
                    "type": "org_chart_hierarchy", "height": 460,
                    "props": {"title": "4 PARTITIONS · 3 CHEFS", "root": "GROUP: quickbite-kitchen", "children": "CHEF 1 [P0+P3],CHEF 2 [P1],CHEF 3 [P2]"}
                }),
                ("143_2x_load_on_chef_1.png", 17.3, 21.9, {
                    "type": "bar_chart_race", "height": 430,
                    "props": {"title": "PARTITION LOAD PER CHEF", "unit": "x", "decimals": 0, "bars": [
                        {"label": "Chef 1 (P0+P3)", "value": 2, "highlight": True},
                        {"label": "Chef 2 (P1)", "value": 1},
                        {"label": "Chef 3 (P2)", "value": 1},
                    ]}
                }),
                ("144_4_lanes_4_chefs.png", 21.9, 26.8, {
                    "type": "ratio_split_meter", "height": 380,
                    "props": {"title": "4TH CHEF JOINS -> 1:1 BALANCE", "left_label": "ACTIVE CHEFS (4/4)", "right_label": "IDLE (0%)", "left_pct": 100}
                }),
                ("145_5th_idle_chef.png", 26.8, 31.5, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "5TH CHEF IDLE", "subtext": "MAX PARALLELISM = PARTITION COUNT", "color": "amber", "shape": "rect"}
                }),
                ("146_classic_freeze.png", 31.5, 37.1, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "crimson", "label": "CLASSIC PROTOCOL", "headline": "STOP-THE-WORLD FREEZE", "subline": "1 member joins -> every chef stops cooking."}
                }),
                ("147_kip_848_no_freeze.png", 37.1, 44.0, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "CLASSIC", "left_title": "ALL CHEFS PAUSE", "left_copy": "Global stop-the-world barrier on every change.", "right_kicker": "KAFKA 4.0 · KIP-848", "right_title": "ZERO FREEZE", "right_copy": "Chef 3 crashes; Chef 1 & 2 keep cooking nonstop.", "badge": "VS", "accent": "#10B981"},
                    "ann": {"shape": "box", "label": "KIP-848"}
                }),
                ("148_target_assignment.png", 44.0, 49.9, {
                    "type": "process_cycle_wheel", "height": 450,
                    "props": {"title": "SERVER-SIDE ASSIGNMENT", "center_label": "COORDINATOR", "nodes": ["COMPUTE MAP", "HEARTBEAT", "ASSIGN DELTA", "COOK"], "accent": "#38BDF8"}
                }),
                ("149_assignor_patterns.png", 49.9, 55.0, {
                    "type": "index_card_stack", "height": 460,
                    "props": {"heading": "ASSIGNOR STRATEGIES", "stagger": 0.35, "cards": [
                        {"code": "01", "text": "RangeAssignor — contiguous slices per topic"},
                        {"code": "02", "text": "RoundRobin — even spread across topics"},
                        {"code": "03", "text": "Uniform / Sticky — minimal partition movement"},
                    ]}
                }),
                ("150_heartbeat_vs_poll.png", 55.0, 59.8, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "DUAL-THREAD CONSUMER", "layers": "BG HEARTBEAT THREAD,COORDINATOR PING,MAIN POLL() LOOP,BUSINESS PROCESSING"}
                }),
                ("151_heartbeat_timeout.png", 59.8, 66.2, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "crimson", "label": "HEARTBEAT TIMEOUT", "prefix": "", "suffix": " ms", "decimals": 0, "caption": "Crash detected -> partition evicted", "_v0": 0, "_v1": 2400}
                }),
                ("152_poll_stall_evict.png", 66.2, 71.6, {
                    "type": "gauge_dial_meter", "height": 420,
                    "props": {"title": "COOKING POLL STALL", "value": 3200, "max": 3500, "unit": "ms", "status_text": "POLL STALLED -> EVICTED", "accent": "#E11D2E"}
                }),
                ("153_poll_budget_rule.png", 71.6, 77.5, {
                    "type": "formula_chalkboard", "height": 430,
                    "props": {"title": "POLL BUDGET INVARIANT", "equation": "batch_time < max.poll.interval.ms", "steps": ["01  Keep max.poll.records small", "02  Never block poll() loop on slow I/O", "03  Offload heavy work or pause()"], "accent": "#FACC15"}
                }),
                ("154_rebalance_storm.png", 77.5, 82.4, {
                    "type": "domino_chain", "height": 380,
                    "props": {"title": "REBALANCE STORM CASCADE", "steps": ["SLOW COOK", "EVICT", "SHIFT", "TIMEOUT", "STORM"], "accent": "#E11D2E"}
                }),
                ("155_static_member_id.png", 82.4, 87.4, {
                    "type": "myth_bust_shredder", "height": 400,
                    "props": {"claim": "MYTH: Pod restart always triggers rebalance.", "fact": "FACT: group.instance.id keeps 0 rebalances."}
                }),
                ("156_group_epoch_fence.png", 87.4, 93.4, {
                    "type": "law_gazette_amendment", "height": 420,
                    "props": {"section": "GROUP EPOCH FENCE // KIP-848", "oldText": "Zombie Epoch 1 chef commits stale offset.", "newText": "Coordinator Epoch 2 shield rejects stale commit."}
                }),
                ("157_follower_fetch.png", 93.4, 98.7, {
                    "type": "sankey_money_flow", "height": 430,
                    "props": {"title": "AZ-LOCAL FOLLOWER FETCH", "source": "ZONE-A", "flows": "Local Follower:85,Cross-AZ Link:15"}
                }),
                ("158_share_groups.png", 98.7, 105.9, {
                    "type": "venn_overlap_diagram", "height": 430,
                    "props": {"title": "KIP-932 SHARE GROUPS (QUEUES)", "left_label": "KAFKA LOG", "right_label": "QUEUE WORKERS", "center_label": "1 LANE -> N", "accent": "#38BDF8"},
                    "ann": {"shape": "circle", "label": "KIP-932"}
                }),
                ("159_poison_pill_block.png", 105.9, 111.6, {
                    "type": "notification_stack", "height": 480,
                    "props": {"alerts": [
                        {"app": "SLOT 5", "time": "ERROR", "text": "Corrupt JSON order — Poison Pill"},
                        {"app": "CONSUMER", "time": "STUCK", "text": "Crash loop on offset 5"},
                        {"app": "BACKLOG", "time": "BLOCKED", "text": "1,000 valid orders frozen behind"},
                    ]}
                }),
                ("160_dlt_escape_hatch.png", 111.6, 117.4, {
                    "type": "receipt_ledger_roll", "height": 480,
                    "props": {"title": "DLT ESCAPE HATCH", "ref": "orders.dlt", "rows": [
                        {"label": "Corrupt Slot 5", "value": "-> orders.dlt"},
                        {"label": "Commit Offset", "value": "ADVANCE"},
                        {"label": "1,000 Orders", "value": "UNBLOCKED"},
                    ], "total_label": "PIPELINE STATUS", "total_value": "FLOWING", "accent": "#10B981"}
                }),
            ],
        },

        # =====================================================================
        # CH10: Exactly-Once Semantics (EOS), Transactions & Outbox (161..180)
        # =====================================================================
        {
            "id": "ch10",
            "filename": "episode_kafka_ch10.json",
            "title": "Exactly-Once Semantics (EOS), Transactions & Outbox",
            "mood": "tension",
            "dur": 126.2,
            "stations": [
                ("161_3_delivery_modes.png", 0.0, 13.4, {
                    "type": "index_card_stack", "height": 460,
                    "props": {"heading": "3 DELIVERY SEMANTICS", "stagger": 0.45, "cards": [
                        {"code": "01", "text": "At-Most-Once: fast, may lose messages (gaps)"},
                        {"code": "02", "text": "At-Least-Once: zero loss, may duplicate"},
                        {"code": "03", "text": "Exactly-Once (EOS): 1-to-1 exact match"},
                    ]},
                    "ann": {"shape": "circle", "label": "1:1 EXACT"}
                }),
                ("162_atomic_multi_lane.png", 13.4, 20.6, {
                    "type": "venn_overlap_diagram", "height": 430,
                    "props": {"title": "ATOMIC MULTI-TOPIC ENVELOPE", "left_label": "orders.placed", "right_label": "payments.charged", "center_label": "ALL OR 0", "accent": "#10B981"}
                }),
                ("163_transactional_id.png", 20.6, 24.8, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "transactional.id", "subtext": "PERMANENT PRODUCER IDENTITY", "color": "emerald", "shape": "rect"}
                }),
                ("164_tx_coordinator.png", 24.8, 32.4, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "TRANSACTION COORDINATOR", "layers": "PRODUCER (tx.id),COORDINATOR BROKER,__transaction_state LOG,TARGET PARTITIONS"}
                }),
                ("165_zombie_tx_fenced.png", 32.4, 37.6, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "ZOMBIE PRODUCER", "left_title": "EPOCH 1", "left_copy": "Wakes from GC pause and tries to commit.", "right_kicker": "COORDINATOR GATE", "right_title": "EPOCH 2 FENCE", "right_copy": "ProducerFencedException blocks stale write.", "badge": "BLOCK", "accent": "#E11D2E"}
                }),
                ("166_5_step_tx_flow.png", 37.6, 43.0, {
                    "type": "timeline_ribbon_scrub", "height": 380,
                    "props": {"title": "5-STEP TRANSACTION PROTOCOL", "milestones": [
                        {"date": "01", "label": "initTransactions"},
                        {"date": "02", "label": "begin"},
                        {"date": "03", "label": "send"},
                        {"date": "04", "label": "sendOffsets"},
                        {"date": "05", "label": "commit"},
                    ]},
                    "ann": {"shape": "underline", "label": "5 STEPS"}
                }),
                ("167_commit_markers.png", 43.0, 47.9, {
                    "type": "magnifying_glass_scan", "height": 420,
                    "props": {"header": "PARTITION LOG // MARKERS", "body_text": "Upon commit, the coordinator writes an invisible COMMIT control marker into every touched partition.", "focus_label": "CONTROL RECORD", "accent": "#10B981"}
                }),
                ("168_read_uncommitted.png", 47.9, 54.4, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "crimson", "label": "DIRTY READS", "headline": "read_uncommitted", "subline": "Reads all records up to HW — including uncommitted & aborted."}
                }),
                ("169_read_committed.png", 54.4, 59.2, {
                    "type": "quote_monolith_card", "height": 390,
                    "props": {"quote": "read_committed consumers only deliver records sealed by a COMMIT marker.", "author": "ISOLATION LEVEL", "source": "Kafka Consumer Config", "accent": "#10B981"}
                }),
                ("170_lso_stall_trap.png", 59.2, 65.8, {
                    "type": "balance_scale_tilt", "height": 420,
                    "props": {"title": "LSO STALL TRAP", "left_label": "OPEN TX BLOCKS LSO", "left_value": 1, "right_label": "HELD READERS", "right_value": 100, "unit": "%", "accent": "#E11D2E"}
                }),
                ("171_tx_timeout_abort.png", 65.8, 71.7, {
                    "type": "countdown_clock", "height": 380,
                    "props": {"label": "transaction.timeout.ms", "from_seconds": 60, "to_seconds": 0, "caption": "TIMEOUT -> ABORT STAMP -> LSO UNLOCKED"}
                }),
                ("172_consume_xform_produce.png", 71.7, 78.7, {
                    "type": "process_cycle_wheel", "height": 450,
                    "props": {"title": "CONSUME -> TRANSFORM -> PRODUCE", "center_label": "1 TX", "nodes": ["POLL IN", "TRANSFORM", "PRODUCE OUT", "SEND OFFSETS"], "accent": "#10B981"},
                    "ann": {"shape": "circle", "label": "ATOMIC EOS"}
                }),
                ("173_eos_2pc_overhead.png", 78.7, 84.4, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "dark", "label": "2PC LATENCY OVERHEAD", "prefix": "+", "suffix": "%", "decimals": 0, "caption": "Extra latency vs plain idempotent producer", "_v0": 0, "_v1": 10}
                }),
                ("174_sql_db_boundary.png", 84.4, 89.5, {
                    "type": "myth_bust_shredder", "height": 400,
                    "props": {"claim": "MYTH: Kafka TX can roll back external SQL DBs.", "fact": "FACT: Kafka EOS ends at the Kafka broker boundary."}
                }),
                ("175_outbox_pattern.png", 89.5, 96.2, {
                    "type": "domino_chain", "height": 380,
                    "props": {"title": "TRANSACTIONAL OUTBOX PATTERN", "steps": ["SQL TX", "OUTBOX ROW", "WAL LOG", "DEBEZIUM", "KAFKA"], "accent": "#38BDF8"}
                }),
                ("176_idempotent_db_upsert.png", 96.2, 101.4, {
                    "type": "law_gazette_amendment", "height": 420,
                    "props": {"section": "SINK IDEMPOTENCY", "oldText": "Blind INSERT creates duplicate SQL rows on replay.", "newText": "PRIMARY KEY UPSERT guarantees 0 duplicate rows."}
                }),
                ("177_aborted_in_log.png", 101.4, 107.7, {
                    "type": "redacted_file_reveal", "height": 440,
                    "props": {"doc_id": "LOG SEGMENT // ABORTED", "classification": "SKIPPED", "lines": [
                        {"label": "OFFSET 410", "text": "Aborted Order #992", "redacted": True},
                        {"label": "MARKER", "text": "ABORT STAMP IN LOG", "redacted": True},
                        {"label": "READER", "text": "read_committed skips cleanly", "redacted": False},
                    ]}
                }),
                ("178_tx_recovery.png", 107.7, 115.3, {
                    "type": "notification_stack", "height": 480,
                    "props": {"alerts": [
                        {"app": "BROKER 2", "time": "CRASHED", "text": "Old TX Coordinator offline"},
                        {"app": "BROKER 3", "time": "ELECTED", "text": "Reads __transaction_state log"},
                        {"app": "STATUS", "time": "RECOVERED", "text": "Pending commit finalized cleanly"},
                    ]}
                }),
                ("179_eos_full_shield.png", 115.3, 121.1, {
                    "type": "formula_chalkboard", "height": 430,
                    "props": {"title": "FULL EOS SHIELD", "equation": "EOS = tx.id + acks=all + read_committed", "steps": ["01  Producer transactional.id", "02  Broker idempotent sequence table", "03  Consumer isolation.level=read_committed"], "accent": "#10B981"}
                }),
                ("180_zero_loss_zero_dup.png", 121.1, 126.2, {
                    "type": "receipt_ledger_roll", "height": 480,
                    "props": {"title": "END-TO-END AUDIT", "ref": "EOS VERIFIED", "rows": [
                        {"label": "Orders Sent", "value": "5"},
                        {"label": "Lost Orders", "value": "0"},
                        {"label": "Duplicate Pizzas", "value": "0"},
                    ], "total_label": "KITCHEN OUTPUT", "total_value": "5 PIZZAS", "accent": "#10B981"}
                }),
            ],
        },

        # =====================================================================
        # CH11: Schema Registry, Serialization & Compatibility (181..200)
        # =====================================================================
        {
            "id": "ch11",
            "filename": "episode_kafka_ch11.json",
            "title": "Schema Registry, Wire Format & Compatibility",
            "mood": "reveal",
            "dur": 116.1,
            "stations": [
                ("181_schema_mismatch.png", 0.0, 11.6, {
                    "type": "notification_stack", "height": 480,
                    "props": {"alerts": [
                        {"app": "PRODUCER", "time": "DEPLOY", "text": "Changed price: 499 -> \"499\""},
                        {"app": "DESERIALIZER", "time": "FATAL", "text": "ClassCastException / JSON parse fail"},
                        {"app": "KITCHEN", "time": "CRASHED", "text": "Consumer halted on schema mismatch"},
                    ]},
                    "ann": {"shape": "circle", "label": "CRASH!"}
                }),
                ("182_schema_registry.png", 11.6, 18.2, {
                    "type": "org_chart_hierarchy", "height": 460,
                    "props": {"title": "SCHEMA REGISTRY BLUEPRINTS", "root": "REGISTRY (ID -> SCHEMA)", "children": "ID 101: V1,ID 102: V2,ID 103: V3"}
                }),
                ("183_5_byte_wire_frame.png", 18.2, 23.7, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "5-BYTE WIRE HEADER", "layers": "BYTE 0: MAGIC (0x00),BYTES 1-4: SCHEMA ID (INT),BYTES 5..N: BINARY PAYLOAD"}
                }),
                ("184_avro_protobuf_json.png", 23.7, 29.0, {
                    "type": "index_card_stack", "height": 460,
                    "props": {"heading": "3 SUPPORTED FORMATS", "stagger": 0.4, "cards": [
                        {"code": "01", "text": "Apache Avro — compact binary + rich evolution"},
                        {"code": "02", "text": "Protobuf — fast typed RPC + gRPC native"},
                        {"code": "03", "text": "JSON Schema — human-readable contract rules"},
                    ]}
                }),
                ("185_75_smaller_bytes.png", 29.0, 34.7, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "dark", "label": "PAYLOAD SIZE REDUCTION", "prefix": "-", "suffix": "%", "decimals": 0, "caption": "No repeated JSON field names on the wire", "_v0": 0, "_v1": 75},
                    "ann": {"shape": "box", "label": "-75% BYTES"}
                }),
                ("186_subject_strategies.png", 34.7, 40.6, {
                    "type": "bar_chart_race", "height": 430,
                    "props": {"title": "SUBJECT NAMING STRATEGIES", "unit": "", "decimals": 0, "bars": [
                        {"label": "TopicName", "value": 100, "highlight": True},
                        {"label": "RecordName", "value": 80},
                        {"label": "TopicRecordName", "value": 65},
                    ]}
                }),
                ("187_multi_type_topic.png", 40.6, 46.7, {
                    "type": "sankey_money_flow", "height": 430,
                    "props": {"title": "RECORDNAME MULTI-TYPE TOPIC", "source": "orders", "flows": "OrderPlaced:65,OrderCancelled:35"}
                }),
                ("188_backward_compat.png", 46.7, 52.2, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "BACKWARD COMPAT", "left_title": "NEW V2 CONSUMER", "left_copy": "Reads old V1 data using default values.", "right_kicker": "ALLOWED", "right_title": "DELETE / OPTIONAL ADD", "right_copy": "Never add required field without default.", "badge": "V2<-V1", "accent": "#10B981"}
                }),
                ("189_forward_compat.png", 52.2, 58.1, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "dark", "label": "FORWARD COMPATIBILITY", "headline": "V1 READS V2 DATA", "subline": "Old consumer safely ignores unknown new fields."}
                }),
                ("190_full_compatibility.png", 58.1, 64.1, {
                    "type": "venn_overlap_diagram", "height": 430,
                    "props": {"title": "FULL COMPATIBILITY MODE", "left_label": "BACKWARD", "right_label": "FORWARD", "center_label": "DEFAULTS ONLY", "accent": "#10B981"}
                }),
                ("191_transitive_check.png", 64.1, 69.1, {
                    "type": "timeline_ribbon_scrub", "height": 380,
                    "props": {"title": "TRANSITIVE CHAIN CHECK", "milestones": [
                        {"date": "V1", "label": "Checked"},
                        {"date": "V2", "label": "Checked"},
                        {"date": "V3", "label": "Verified vs V1+V2"},
                    ]}
                }),
                ("192_409_conflict_block.png", 69.1, 74.3, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "409 CONFLICT", "subtext": "BREAKING SCHEMA REJECTED AT GATE", "color": "crimson", "shape": "rect"},
                    "ann": {"shape": "circle", "label": "HTTP 409"}
                }),
                ("193_upgrade_order.png", 74.3, 80.3, {
                    "type": "missing_rung_ladder", "height": 460,
                    "props": {"title": "SAFE UPGRADE ORDER", "missing_index": 3, "rungs": ["BACKWARD: CONSUMERS 1ST", "THEN PRODUCERS", "FORWARD: PRODUCERS 1ST", "WRONG ORDER = CRASH"]}
                }),
                ("194_ci_cd_schema_gate.png", 80.3, 86.5, {
                    "type": "law_gazette_amendment", "height": 420,
                    "props": {"section": "PRODUCTION GUARDRAIL", "oldText": "auto.register.schemas = true (ad-hoc prod writes)", "newText": "auto.register.schemas = false (CI/CD only)"}
                }),
                ("195_specific_vs_generic.png", 86.5, 91.7, {
                    "type": "balance_scale_tilt", "height": 420,
                    "props": {"title": "SPECIFIC vs GENERIC RECORD", "left_label": "SPECIFIC (TYPED)", "left_value": 95, "right_label": "GENERIC (MAP)", "right_value": 60, "unit": "%", "accent": "#38BDF8"}
                }),
                ("196_logical_types.png", 91.7, 96.0, {
                    "type": "receipt_ledger_roll", "height": 480,
                    "props": {"title": "AVRO LOGICAL TYPES", "ref": "PRECISION", "rows": [
                        {"label": "Currency / Price", "value": "decimal(10,2)"},
                        {"label": "Order Time", "value": "timestamp-millis"},
                        {"label": "Order Date", "value": "date"},
                    ], "total_label": "FLOAT DRIFT", "total_value": "ZERO", "accent": "#10B981"}
                }),
                ("197_shared_references.png", 96.0, 101.0, {
                    "type": "process_cycle_wheel", "height": 450,
                    "props": {"title": "SCHEMA REFERENCES", "center_label": "address.avsc", "nodes": ["ORDER", "DRIVER", "INVOICE", "REUSE"], "accent": "#FACC15"}
                }),
                ("198_pii_data_rules.png", 101.0, 105.9, {
                    "type": "redacted_file_reveal", "height": 440,
                    "props": {"doc_id": "DATA CONTRACT // PII", "classification": "PROTECTED", "lines": [
                        {"label": "TAG", "text": "PII: phone, card_last4", "redacted": True},
                        {"label": "RULE", "text": "price > 0 & len(id) == 12", "redacted": True},
                        {"label": "ACTION", "text": "Auto-encrypt or route to DLT", "redacted": False},
                    ]}
                }),
                ("199_migration_rule.png", 105.9, 111.4, {
                    "type": "formula_chalkboard", "height": 430,
                    "props": {"title": "SCHEMA MIGRATION RULE", "equation": "v2.dollars = v1.cents ÷ 100.0", "steps": ["01  CEL / JSONata transform rule", "02  On-the-fly V1 -> V2 conversion", "03  Zero app downtime during refactor"], "accent": "#38BDF8"}
                }),
                ("200_evolution_matrix.png", 111.4, 116.1, {
                    "type": "heatmap_matrix_grid", "height": 440,
                    "props": {"title": "SCHEMA EVOLUTION MATRIX (4x4)", "rows": 4, "cols": 4}
                }),
            ],
        },

        # =====================================================================
        # CH12: Kafka Connect, SMTs, CDC & DLQ (201..220)
        # =====================================================================
        {
            "id": "ch12",
            "filename": "episode_kafka_ch12.json",
            "title": "Kafka Connect, SMTs, Debezium CDC & DLQ",
            "mood": "analytical",
            "dur": 112.5,
            "stations": [
                ("201_kafka_connect.png", 0.0, 10.0, {
                    "type": "kinetic_title_stamp", "height": 390,
                    "props": {"chapter_num": "CH 12 · KAFKA CONNECT", "headline": "ZERO-CODE PIPELINES", "highlight_x": "BRIDGE", "subtitle": "Plug-and-play connectors link DBs, S3, and Kafka.", "accent": "#38BDF8"},
                    "ann": {"shape": "circle", "label": "NO CODE"}
                }),
                ("202_source_connector.png", 10.0, 15.1, {
                    "type": "domino_chain", "height": 380,
                    "props": {"title": "SOURCE CONNECTOR FLOW", "steps": ["POSTGRES DB", "SOURCE", "CONVERTER", "KAFKA TOPIC"], "accent": "#10B981"}
                }),
                ("203_sink_connector.png", 15.1, 20.4, {
                    "type": "sankey_money_flow", "height": 430,
                    "props": {"title": "SINK CONNECTOR OUTPUT", "source": "Kafka", "flows": "S3 Lake:55,Snowflake:30,Elastic:15"}
                }),
                ("204_connector_tasks.png", 20.4, 25.6, {
                    "type": "bar_chart_race", "height": 430,
                    "props": {"title": "1 CONNECTOR -> 4 PARALLEL TASKS", "unit": "x", "decimals": 0, "bars": [
                        {"label": "Task 0", "value": 25, "highlight": True},
                        {"label": "Task 1", "value": 25, "highlight": True},
                        {"label": "Task 2", "value": 25, "highlight": True},
                        {"label": "Task 3", "value": 25, "highlight": True},
                    ]}
                }),
                ("205_distributed_workers.png", 25.6, 31.9, {
                    "type": "org_chart_hierarchy", "height": 460,
                    "props": {"title": "DISTRIBUTED CONNECT CLUSTER", "root": "CONNECT WORKER POOL", "children": "WORKER 1,WORKER 2,WORKER 3 [FAILOVER]"}
                }),
                ("206_connect_internal_logs.png", 31.9, 38.0, {
                    "type": "index_card_stack", "height": 460,
                    "props": {"heading": "3 INTERNAL CONNECT TOPICS", "stagger": 0.4, "cards": [
                        {"code": "01", "text": "connect-configs — connector JSON definitions"},
                        {"code": "02", "text": "connect-offsets — source DB/file positions"},
                        {"code": "03", "text": "connect-status — live task health states"},
                    ]}
                }),
                ("207_converter_bridge.png", 38.0, 42.7, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "CONVERTER BRIDGE", "layers": "INTERNAL STRUCT,AVRO / PROTOBUF / JSON CONVERTER,RAW WIRE BYTES"}
                }),
                ("208_inline_smts.png", 42.7, 47.9, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "amber", "label": "INLINE TRANSFORMS", "headline": "SMTs EDIT IN FLIGHT", "subline": "Single Message Transforms mutate events without extra apps."}
                }),
                ("209_smt_mask_drop.png", 47.9, 52.5, {
                    "type": "redacted_file_reveal", "height": 440,
                    "props": {"doc_id": "SMT // MaskField", "classification": "PII MASKED", "lines": [
                        {"label": "CARD NO", "text": "****-****-****-4242", "redacted": True},
                        {"label": "CVV", "text": "DROPPED BY ReplaceField", "redacted": True},
                        {"label": "S3 OUTPUT", "text": "PCI-safe clean record", "redacted": False},
                    ]}
                }),
                ("210_smt_date_router.png", 52.5, 56.7, {
                    "type": "timeline_ribbon_scrub", "height": 380,
                    "props": {"title": "TimestampRouter DAILY BUCKETS", "milestones": [
                        {"date": "DAY 1", "label": "orders-2026-12-27"},
                        {"date": "DAY 2", "label": "orders-2026-12-28"},
                        {"date": "DAY 3", "label": "orders-2026-12-29"},
                    ]}
                }),
                ("211_smt_unwrap_stamp.png", 56.7, 62.3, {
                    "type": "magnifying_glass_scan", "height": 420,
                    "props": {"header": "SMT CHAIN // UNWRAP & STAMP", "body_text": "ExtractField$Value unwraps nested payload; InsertField$Value stamps static region=ap-south-1 tag.", "focus_label": "INLINE ENRICH", "accent": "#38BDF8"}
                }),
                ("212_jdbc_query_poll.png", 62.3, 68.7, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "JDBC POLLING", "left_title": "SELECT * WHERE ts > ?", "left_copy": "Adds DB query load & misses SQL hard DELETEs.", "right_kicker": "LIMITATION", "right_title": "BLIND TO DELETES", "right_copy": "Deleted rows vanish without leaving a trace.", "badge": "GAP", "accent": "#E11D2E"}
                }),
                ("213_debezium_wal_cdc.png", 68.7, 76.2, {
                    "type": "myth_bust_shredder", "height": 400,
                    "props": {"claim": "MYTH: CDC polls database tables every second.", "fact": "FACT: Debezium tails Postgres WAL log directly."}
                }),
                ("214_cdc_before_after.png", 76.2, 81.7, {
                    "type": "receipt_ledger_roll", "height": 480,
                    "props": {"title": "DEBEZIUM ENVELOPE", "ref": "op: \"u\"", "rows": [
                        {"label": "before.status", "value": "\"BAKING\""},
                        {"label": "after.status", "value": "\"DISPATCHED\""},
                        {"label": "source.lsn", "value": "0x18A4F20"},
                    ], "total_label": "CAPTURE", "total_value": "I / U / D", "accent": "#10B981"},
                    "ann": {"shape": "circle", "label": "WAL CDC"}
                }),
                ("215_s3_parquet_sink.png", 81.7, 87.7, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "dark", "label": "S3 PARQUET FLUSH BATCH", "prefix": "", "suffix": " events", "decimals": 0, "caption": "Bundled cleanly into columnar Parquet files", "_v0": 0, "_v1": 10000}
                }),
                ("216_connect_dlq.png", 87.7, 92.8, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "connect.dlt", "subtext": "errors.tolerance = all ISOLATES BAD RECORDS", "color": "amber", "shape": "rect"}
                }),
                ("217_dlq_trace_headers.png", 92.8, 97.7, {
                    "type": "quote_monolith_card", "height": 390,
                    "props": {"quote": "Every DLQ message carries exact exception class, stacktrace, topic, partition, and offset headers.", "author": "DLQ TRACE HEADERS", "source": "Kafka Connect Error Reporter", "accent": "#FACC15"}
                }),
                ("218_sink_upsert_key.png", 97.7, 102.8, {
                    "type": "law_gazette_amendment", "height": 420,
                    "props": {"section": "SINK WRITE MODE", "oldText": "insert.mode = insert -> duplicate primary key error", "newText": "insert.mode = upsert + pk.mode = record_key"}
                }),
                ("219_connect_rest_api.png", 102.8, 107.5, {
                    "type": "process_cycle_wheel", "height": 450,
                    "props": {"title": "CONNECT REST API (:8083)", "center_label": "REST", "nodes": ["DEPLOY", "PAUSE", "RESUME", "RESTART"], "accent": "#38BDF8"}
                }),
                ("220_task_rebalance.png", 107.5, 112.5, {
                    "type": "ratio_split_meter", "height": 380,
                    "props": {"title": "INCREMENTAL COOPERATIVE REBALANCE", "left_label": "ONLY FAILED TASK 2 MOVES", "right_label": "UNAFFECTED", "left_pct": 25}
                }),
            ],
        },

        # =====================================================================
        # CH13: Kafka Streams, RocksDB, Windows & Queries (221..240)
        # =====================================================================
        {
            "id": "ch13",
            "filename": "episode_kafka_ch13.json",
            "title": "Kafka Streams, State Stores, Windows & Queries",
            "mood": "reveal",
            "dur": 114.6,
            "stations": [
                ("221_streams_library.png", 0.0, 11.5, {
                    "type": "myth_bust_shredder", "height": 400,
                    "props": {"claim": "MYTH: Stream processing needs a separate Spark/Flink cluster.", "fact": "FACT: Kafka Streams runs inside your Java microservice."},
                    "ann": {"shape": "circle", "label": "LIBRARY"}
                }),
                ("222_topology_dag.png", 11.5, 18.0, {
                    "type": "domino_chain", "height": 380,
                    "props": {"title": "STREAMS DAG TOPOLOGY", "steps": ["SOURCE", "FILTER", "AGGREGATE", "SINK"], "accent": "#38BDF8"}
                }),
                ("223_kstream_events.png", 18.0, 22.9, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "light", "label": "APPEND EVENT STREAM", "headline": "KStream = EVERY ORDER", "subline": "Each pizza order is an immutable, independent record."}
                }),
                ("224_ktable_state.png", 22.9, 28.7, {
                    "type": "timeline_ribbon_scrub", "height": 380,
                    "props": {"title": "KTable LIVE UPSERT STATE (ORDER 101)", "milestones": [
                        {"date": "T1", "label": "PLACED"},
                        {"date": "T2", "label": "BAKING"},
                        {"date": "T3", "label": "DELIVERED"},
                    ]}
                }),
                ("225_globalktable.png", 28.7, 34.0, {
                    "type": "ratio_split_meter", "height": 380,
                    "props": {"title": "GlobalKTable FULL BROADCAST", "left_label": "MENU TABLE IN EVERY POD", "right_label": "SHARD", "left_pct": 100}
                }),
                ("226_stream_table_dual.png", 34.0, 40.3, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "STREAM -> TABLE", "left_title": "AGGREGATE / COUNT", "left_copy": "Summing a KStream produces a live KTable.", "right_kicker": "TABLE -> STREAM", "right_title": "toStream() CHANGELOG", "right_copy": "Emitting KTable updates produces a KStream.", "badge": "<->", "accent": "#FACC15"},
                    "ann": {"shape": "box", "label": "DUALITY"}
                }),
                ("227_stateless_ops.png", 40.3, 44.8, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "STATELESS", "subtext": "filter() · map() · flatMap() IN RAM ONLY", "color": "emerald", "shape": "rect"}
                }),
                ("228_stateful_ops.png", 44.8, 49.6, {
                    "type": "index_card_stack", "height": 460,
                    "props": {"heading": "STATEFUL OPERATIONS", "stagger": 0.4, "cards": [
                        {"code": "01", "text": "count() & aggregate() — running totals"},
                        {"code": "02", "text": "join() — correlate two streams by key"},
                        {"code": "03", "text": "Requires local persistent StateStore"},
                    ]}
                }),
                ("229_rocksdb_store.png", 49.6, 55.4, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "EMBEDDED ROCKSDB SSD STORE", "layers": "MEMTABLE (RAM),BLOCK CACHE,LSM-TREE SST FILES (NVME SSD),GBs OF LOCAL STATE"}
                }),
                ("230_changelog_topic.png", 55.4, 62.5, {
                    "type": "process_cycle_wheel", "height": 450,
                    "props": {"title": "FAULT-TOLERANT CHANGELOG", "center_label": "RESTORE", "nodes": ["WRITE STATE", "COMPACT LOG", "POD CRASH", "REBUILD"], "accent": "#10B981"}
                }),
                ("231_standby_replica.png", 62.5, 67.8, {
                    "type": "balance_scale_tilt", "height": 420,
                    "props": {"title": "num.standby.replicas = 1", "left_label": "COLD REBUILD", "left_value": 45, "right_label": "WARM STANDBY", "right_value": 2, "unit": "s", "accent": "#10B981"}
                }),
                ("232_repartition_topic.png", 67.8, 72.3, {
                    "type": "magnifying_glass_scan", "height": 420,
                    "props": {"header": "KEY CHANGE // REPARTITION", "body_text": "Calling selectKey() marks the stream for repartitioning; Kafka auto-creates an internal shuffle topic.", "focus_label": "SHUFFLE TOPIC", "accent": "#FACC15"}
                }),
                ("233_co_partitioning.png", 72.3, 77.5, {
                    "type": "law_gazette_amendment", "height": 420,
                    "props": {"section": "STREAM JOIN REQUIREMENT", "oldText": "Topic A (4p) JOIN Topic B (6p) -> TopologyException", "newText": "Co-partitioned: same partition count & keyer"}
                }),
                ("234_event_vs_proc_time.png", 77.5, 82.7, {
                    "type": "quote_monolith_card", "height": 390,
                    "props": {"quote": "Event Time = when the customer tapped Order. Processing Time = when the worker read it.", "author": "TIMESTAMP EXTRACTOR", "source": "Kafka Streams Core", "accent": "#38BDF8"}
                }),
                ("235_tumbling_window.png", 82.7, 87.4, {
                    "type": "bar_chart_race", "height": 430,
                    "props": {"title": "TUMBLING WINDOW (5m FIXED)", "unit": "m", "decimals": 0, "bars": [
                        {"label": "00:00-00:05", "value": 5, "highlight": True},
                        {"label": "00:05-00:10", "value": 5},
                        {"label": "00:10-00:15", "value": 5},
                    ]}
                }),
                ("236_hopping_window.png", 87.4, 92.3, {
                    "type": "heatmap_matrix_grid", "height": 440,
                    "props": {"title": "HOPPING WINDOW (5m SIZE · 1m ADVANCE)", "rows": 3, "cols": 6}
                }),
                ("237_session_window.png", 92.3, 98.6, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "dark", "label": "SESSION INACTIVITY GAP", "prefix": "", "suffix": " min", "decimals": 0, "caption": "Expands on activity; closes after 15m idle gap", "_v0": 0, "_v1": 15},
                    "ann": {"shape": "circle", "label": "15m GAP"}
                }),
                ("238_grace_suppress.png", 98.6, 104.4, {
                    "type": "venn_overlap_diagram", "height": 430,
                    "props": {"title": "GRACE + SUPPRESS", "left_label": "GRACE PERIOD", "right_label": "SUPPRESS()", "center_label": "1 FINAL RESULT", "accent": "#10B981"}
                }),
                ("239_interactive_query.png", 104.4, 110.0, {
                    "type": "org_chart_hierarchy", "height": 460,
                    "props": {"title": "INTERACTIVE QUERIES (IQv2)", "root": "API GATEWAY", "children": "POD 1 ROCKSDB,POD 2 ROCKSDB,POD 3 ROCKSDB"}
                }),
                ("240_punctuate_timer.png", 110.0, 114.6, {
                    "type": "countdown_clock", "height": 380,
                    "props": {"label": "PUNCTUATE SCHEDULE", "from_seconds": 300, "to_seconds": 0, "caption": "WALL-CLOCK / STREAM-TIME CLEANUP"}
                }),
            ],
        },

        # =====================================================================
        # CH14: Security, Disaster Recovery (DR) & Observability (241..264)
        # =====================================================================
        {
            "id": "ch14",
            "filename": "episode_kafka_ch14.json",
            "title": "Security Locks, Multi-Region DR & Observability",
            "mood": "mystery",
            "dur": 145.8,
            "stations": [
                ("241_3_security_locks.png", 0.0, 9.7, {
                    "type": "index_card_stack", "height": 460,
                    "props": {"heading": "3 SECURITY SHIELDS", "stagger": 0.4, "cards": [
                        {"code": "01", "text": "Encryption — TLS 1.3 protects wire traffic"},
                        {"code": "02", "text": "Authentication — mTLS / SCRAM / OAuth"},
                        {"code": "03", "text": "Authorization — Topic ACL least privilege"},
                    ]},
                    "ann": {"shape": "circle", "label": "3 LOCKS"}
                }),
                ("242_tls_encryption.png", 9.7, 13.8, {
                    "type": "redacted_file_reveal", "height": 440,
                    "props": {"doc_id": "WIRE TRAFFIC // TLS", "classification": "ENCRYPTED", "lines": [
                        {"label": "PLAINTEXT", "text": "Card & Address exposed", "redacted": True},
                        {"label": "TLS 1.3", "text": "Ciphertext on TCP socket", "redacted": False},
                    ]}
                }),
                ("243_mtls_handshake.png", 13.8, 18.6, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "CLIENT TRUSTSTORE", "left_title": "VERIFIES BROKER", "left_copy": "Checks broker X.509 certificate.", "right_kicker": "BROKER TRUSTSTORE", "right_title": "VERIFIES CLIENT", "right_copy": "Checks client certificate in mTLS.", "badge": "mTLS", "accent": "#10B981"}
                }),
                ("244_sasl_scram_auth.png", 18.6, 23.6, {
                    "type": "myth_bust_shredder", "height": 400,
                    "props": {"claim": "MYTH: SASL/SCRAM sends raw password on wire.", "fact": "FACT: Verifies with salted cryptographic challenge."}
                }),
                ("245_oauthbearer_jwt.png", 23.6, 28.2, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "OAUTHBEARER", "subtext": "ENTERPRISE JWT TOKEN AUTH", "color": "emerald", "shape": "rect"}
                }),
                ("246_sasl_ssl_port.png", 28.2, 34.6, {
                    "type": "formula_chalkboard", "height": 430,
                    "props": {"title": "UNIFIED SECURITY LISTENER", "equation": "SASL_SSL :9093 = TLS + AUTH", "steps": ["01  Encrypts socket with TLS 1.3", "02  Authenticates identity via SCRAM / JWT", "03  Disable plaintext :9092 in prod"], "accent": "#FACC15"}
                }),
                ("247_acl_permissions.png", 34.6, 39.6, {
                    "type": "receipt_ledger_roll", "height": 480,
                    "props": {"title": "TOPIC ACL MATRIX", "ref": "orders.placed", "rows": [
                        {"label": "Checkout App", "value": "ALLOW WRITE"},
                        {"label": "Kitchen Group", "value": "ALLOW READ"},
                        {"label": "Unknown Client", "value": "DENY ALL"},
                    ], "total_label": "DEFAULT", "total_value": "DENY", "accent": "#E11D2E"}
                }),
                ("248_least_privilege.png", 39.6, 45.6, {
                    "type": "law_gazette_amendment", "height": 420,
                    "props": {"section": "LEAST PRIVILEGE ACL", "oldText": "Superuser '*' granted WRITE + DELETE to Kitchen.", "newText": "Kitchen granted READ ONLY; DELETE forbidden."}
                }),
                ("249_broker_to_broker_tls.png", 45.6, 50.9, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "dark", "label": "INTERNAL REPLICATION", "headline": "BROKER <-> BROKER", "subline": "Inter-broker replication locked with SASL_SSL."}
                }),
                ("250_payload_encryption.png", 50.9, 55.5, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "CLIENT-SIDE PAYLOAD ENVELOPE", "layers": "APP ENCRYPTS CARD FIELD,KMS DATA KEY,OPAQUE CIPHERTEXT IN BROKER LOG"}
                }),
                ("251_region_outage_dr.png", 55.5, 67.5, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "SINGLE-REGION RF=3", "left_title": "1 ZONE DOWN = OK", "left_copy": "Survives single availability zone failure.", "right_kicker": "CITY-WIDE OUTAGE", "right_title": "MULTI-REGION DR", "right_copy": "Requires second region cluster for survival.", "badge": "DR", "accent": "#E11D2E"},
                    "ann": {"shape": "box", "label": "2ND REGION"}
                }),
                ("252_mirrormaker_2.png", 67.5, 72.4, {
                    "type": "domino_chain", "height": 380,
                    "props": {"title": "MIRRORMAKER 2 (MM2)", "steps": ["MUMBAI", "CONNECT MM2", "TOPICS+ACLS", "HYDERABAD"], "accent": "#38BDF8"}
                }),
                ("253_active_passive_dr.png", 72.4, 78.0, {
                    "type": "ratio_split_meter", "height": 380,
                    "props": {"title": "ACTIVE-PASSIVE DR SPLIT", "left_label": "MUMBAI (100% LIVE)", "right_label": "HYD STANDBY", "left_pct": 100}
                }),
                ("254_active_active_geo.png", 78.0, 84.1, {
                    "type": "org_chart_hierarchy", "height": 460,
                    "props": {"title": "ACTIVE-ACTIVE ANTI-LOOP", "root": "PREFIXED TOPICS", "children": "mumbai.orders,hyderabad.orders,ZERO INFINITE LOOPS"}
                }),
                ("255_offset_drift_trap.png", 84.1, 89.4, {
                    "type": "balance_scale_tilt", "height": 420,
                    "props": {"title": "CROSS-REGION OFFSET DRIFT", "left_label": "MUMBAI OFFSET", "left_value": 500, "right_label": "HYD OFFSET", "right_value": 482, "unit": "", "accent": "#E11D2E"}
                }),
                ("256_offset_translation.png", 89.4, 96.2, {
                    "type": "magnifying_glass_scan", "height": 420,
                    "props": {"header": "MM2 CHECKPOINT TRANSLATION", "body_text": "MirrorCheckpointConnector maps Mumbai offset 500 -> Hyderabad offset 482 automatically on failover.", "focus_label": "500 -> 482", "accent": "#38BDF8"}
                }),
                ("257_cluster_linking.png", 96.2, 102.6, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "dark", "label": "CLUSTER LINKING OFFSET PARITY", "prefix": "HYD = ", "suffix": "", "decimals": 0, "caption": "Byte-for-byte mirror: Mumbai 500 == Hyderabad 500", "_v0": 482, "_v1": 500}
                }),
                ("258_jmx_prometheus.png", 102.6, 113.3, {
                    "type": "process_cycle_wheel", "height": 450,
                    "props": {"title": "OBSERVABILITY PIPELINE", "center_label": "METRICS", "nodes": ["BROKER JMX", "EXPORTER", "PROMETHEUS", "GRAFANA"], "accent": "#10B981"}
                }),
                ("259_alert_urp_0.png", 113.3, 118.6, {
                    "type": "notification_stack", "height": 480,
                    "props": {"alerts": [
                        {"app": "ALERT 1", "time": "CRIT", "text": "UnderReplicatedPartitions > 0"},
                        {"app": "CAUSE", "time": "DIAG", "text": "Follower behind or broker down"},
                        {"app": "TARGET", "time": "SLA", "text": "Must stay 0 in steady state"},
                    ]}
                }),
                ("260_alert_offline_0.png", 118.6, 124.5, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "OFFLINE > 0", "subtext": "ALERT 2: RED SIREN — PARTITION UNAVAILABLE", "color": "crimson", "shape": "rect"},
                    "ann": {"shape": "circle", "label": "RED SIREN"}
                }),
                ("261_alert_controller.png", 124.5, 128.8, {
                    "type": "gauge_dial_meter", "height": 420,
                    "props": {"title": "ALERT 3 · ACTIVE CONTROLLERS", "value": 1, "max": 3, "unit": "", "status_text": "MUST ALWAYS EQUAL EXACTLY 1", "accent": "#10B981"}
                }),
                ("262_alert_io_saturated.png", 128.8, 134.4, {
                    "type": "bar_chart_race", "height": 430,
                    "props": {"title": "ALERT 4 · IO THREADS IDLE %", "unit": "%", "decimals": 0, "bars": [
                        {"label": "Healthy Idle", "value": 72},
                        {"label": "Warn Threshold", "value": 20},
                        {"label": "Saturated Disk", "value": 8, "highlight": True},
                    ]}
                }),
                ("263_broker_thread_pools.png", 134.4, 139.3, {
                    "type": "sankey_money_flow", "height": 430,
                    "props": {"title": "BROKER THREAD POOLS", "source": "Socket", "flows": "Network Threads:50,IO Disk Threads:50"}
                }),
                ("264_healthy_vs_stuck_lag.png", 139.3, 145.8, {
                    "type": "line_area_trend", "height": 440,
                    "props": {"title": "CONSUMER LAG PATTERN", "subtitle": "SAWTOOTH (HEALTHY) vs STRAIGHT CLIMB (STUCK)", "points": [12, 34, 8, 29, 6, 48, 92], "unit": "k"}
                }),
            ],
        },

        # =====================================================================
        # CH15: Chaos Drills, Capacity Sizing, Anti-Patterns & Comparisons (265..284)
        # =====================================================================
        {
            "id": "ch15",
            "filename": "episode_kafka_ch15.json",
            "title": "10 Chaos Drills, Sizing Math & Comparisons",
            "mood": "tension",
            "dur": 119.0,
            "stations": [
                ("265_drill_poll_storm.png", 0.0, 4.4, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "crimson", "label": "DRILL 01 // POLL STORM", "headline": "LOWER max.poll.records", "subline": "Keep batch processing well below poll interval."}
                }),
                ("266_drill_idle_scale.png", 4.4, 10.8, {
                    "type": "balance_scale_tilt", "height": 420,
                    "props": {"title": "DRILL 02 · 4 LANES · 8 CHEFS", "left_label": "ACTIVE CHEFS", "left_value": 4, "right_label": "IDLE CHEFS", "right_value": 4, "unit": "", "accent": "#FACC15"}
                }),
                ("267_drill_acks_1_loss.png", 10.8, 19.6, {
                    "type": "law_gazette_amendment", "height": 420,
                    "props": {"section": "DRILL 03 // DATA LOSS", "oldText": "acks=1 lost orders when leader crashed pre-sync.", "newText": "acks=all + min.insync.replicas=2 stops loss."},
                    "ann": {"shape": "circle", "label": "ZERO LOSS"}
                }),
                ("268_drill_replay_storm.png", 19.6, 25.8, {
                    "type": "gauge_dial_meter", "height": 420,
                    "props": {"title": "DRILL 04 · REPLAY THROTTLE", "value": 35, "max": 100, "unit": "%", "status_text": "PROTECTS LIVE OS PAGE CACHE", "accent": "#38BDF8"}
                }),
                ("269_drill_hot_key_fix.png", 25.8, 31.0, {
                    "type": "sankey_money_flow", "height": 430,
                    "props": {"title": "DRILL 05 · KEY SALTING", "source": "HotKey", "flows": "Lane 0:25,Lane 1:25,Lane 2:25,Lane 3:25"}
                }),
                ("270_drill_lso_unblock.png", 31.0, 37.2, {
                    "type": "countdown_clock", "height": 380,
                    "props": {"label": "DRILL 06 · HUNG TX", "from_seconds": 60, "to_seconds": 0, "caption": "ABORT STAMPS -> LSO ADVANCES"}
                }),
                ("271_drill_poison_dlt.png", 37.2, 43.0, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "dark", "label": "DRILL 07 · ORDERS UNBLOCKED", "prefix": "", "suffix": " orders", "decimals": 0, "caption": "Poison pill routed to DLT", "_v0": 0, "_v1": 1000}
                }),
                ("272_drill_zombie_block.png", 43.0, 48.9, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "EPOCH SHIELD", "subtext": "DRILL 08: BLOCKS ZOMBIE CONTROLLER & CONSUMER", "color": "crimson", "shape": "rect"}
                }),
                ("273_drill_2_az_outage.png", 48.9, 56.9, {
                    "type": "notification_stack", "height": 480,
                    "props": {"alerts": [
                        {"app": "AZ-1 & AZ-2", "time": "DOWN", "text": "2 of 3 brokers offline"},
                        {"app": "min.isr=2", "time": "GUARD", "text": "Writes paused safely — zero data loss"},
                        {"app": "RECOVERY", "time": "LIVE", "text": "Resumes immediately when broker rejoins"},
                    ]}
                }),
                ("274_drill_offset_reset.png", 56.9, 62.9, {
                    "type": "quote_monolith_card", "height": 390,
                    "props": {"quote": "DRILL 10: When committed offset expires, auto.offset.reset=earliest recovers from the oldest available segment.", "author": "RETENTION RECOVERY", "source": "QuickBite Chaos Runbook", "accent": "#10B981"}
                }),
                ("275_partition_sizing.png", 62.9, 68.3, {
                    "type": "formula_chalkboard", "height": 430,
                    "props": {"title": "PARTITION SIZING FORMULA", "equation": "P = Target_MBps ÷ Single_Lane_MBps", "steps": ["01  Measure target peak throughput", "02  Divide by 1-consumer throughput", "03  Round up for headroom"], "accent": "#38BDF8"},
                    "ann": {"shape": "box", "label": "SIZING"}
                }),
                ("276_disk_sizing.png", 68.3, 75.3, {
                    "type": "receipt_ledger_roll", "height": 480,
                    "props": {"title": "DISK CAPACITY FORMULA", "ref": "STORAGE", "rows": [
                        {"label": "Daily Volume", "value": "× Retention Days"},
                        {"label": "Replication", "value": "× 3 Replicas"},
                        {"label": "Safety Margin", "value": "+25% Buffer"},
                    ], "total_label": "TOTAL DISK", "total_value": "PROVISIONED", "accent": "#FACC15"}
                }),
                ("277_ram_cache_sizing.png", 75.3, 80.4, {
                    "type": "ratio_split_meter", "height": 380,
                    "props": {"title": "RAM PAGE CACHE TARGET", "left_label": "HOLD PEAK 30s IN RAM", "right_label": "DISK SPILL", "left_pct": 100}
                }),
                ("278_no_random_queries.png", 80.4, 86.5, {
                    "type": "myth_bust_shredder", "height": 400,
                    "props": {"claim": "ANTI-PATTERN 1: Query Kafka by random order_id.", "fact": "FACT: Kafka is a sequential log, not an OLTP DB."}
                }),
                ("279_no_giant_blobs.png", 86.5, 91.9, {
                    "type": "bar_chart_race", "height": 430,
                    "props": {"title": "ANTI-PATTERN 2 · NO GIANT BLOBS", "unit": "MB", "decimals": 0, "bars": [
                        {"label": "Giant Video Blob", "value": 50, "highlight": True},
                        {"label": "Safe S3 Pointer", "value": 1},
                    ]}
                }),
                ("280_no_over_sharding.png", 91.9, 96.9, {
                    "type": "missing_rung_ladder", "height": 460,
                    "props": {"title": "ANTI-PATTERN 3 · OVER-SHARDING", "missing_index": 2, "rungs": ["100K PARTITIONS", "TINY BROKERS", "METADATA + FD EXHAUSTION", "SLOW LEADER ELECTIONS"]}
                }),
                ("281_no_infinite_retry.png", 96.9, 101.8, {
                    "type": "process_cycle_wheel", "height": 450,
                    "props": {"title": "ANTI-PATTERN 4 · INFINITE RETRY", "center_label": "NO DLT!", "nodes": ["FAIL", "RETRY", "STALL", "REPEAT"], "accent": "#E11D2E"}
                }),
                ("282_kafka_vs_rabbitmq.png", 101.8, 108.0, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "APACHE KAFKA", "left_title": "SMART CONSUMER · DUMB BROKER", "left_copy": "Immutable log with replay & multi-group fan-out.", "right_kicker": "RABBITMQ", "right_title": "SMART BROKER · DUMB CONSUMER", "right_copy": "Complex routing exchanges, deletes after ack.", "badge": "VS", "accent": "#38BDF8"}
                }),
                ("283_kafka_vs_sqs.png", 108.0, 112.9, {
                    "type": "venn_overlap_diagram", "height": 430,
                    "props": {"title": "KAFKA vs AWS SQS", "left_label": "SQS (EPHEMERAL QUEUE)", "right_label": "KAFKA (REPLAY LOG)", "center_label": "MULTI-GROUP", "accent": "#10B981"}
                }),
                ("284_kafka_vs_pulsar.png", 112.9, 119.0, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "KAFKA vs APACHE PULSAR", "layers": "PULSAR: BROKER + BOOKKEEPER SPLIT,KAFKA: UNIFIED SEGMENT + TIERED STORAGE"}
                }),
            ],
        },

        # =====================================================================
        # CH16: AdminClient, Triage, Presets & Mastery Finale (285..300)
        # =====================================================================
        {
            "id": "ch16",
            "filename": "episode_kafka_ch16.json",
            "title": "Operations, Presets & Kafka 4.0.0 Mastery",
            "mood": "reveal",
            "dur": 106.4,
            "stations": [
                ("285_admin_client.png", 0.0, 6.5, {
                    "type": "index_card_stack", "height": 460,
                    "props": {"heading": "ADMINCLIENT API", "stagger": 0.4, "cards": [
                        {"code": "01", "text": "createTopics() & alterConfigs() via code"},
                        {"code": "02", "text": "describeCluster() & listConsumerGroupOffsets()"},
                        {"code": "03", "text": "GitOps automation without manual CLI SSH"},
                    ]}
                }),
                ("286_rolling_upgrade.png", 6.5, 13.4, {
                    "type": "timeline_ribbon_scrub", "height": 380,
                    "props": {"title": "ZERO-DOWNTIME ROLLING UPGRADE", "milestones": [
                        {"date": "B1", "label": "Upgrade -> Wait URP=0"},
                        {"date": "B2", "label": "Upgrade -> Wait URP=0"},
                        {"date": "B3", "label": "Upgrade -> Wait URP=0"},
                    ]}
                }),
                ("287_disk_full_rescue.png", 13.4, 19.6, {
                    "type": "gauge_dial_meter", "height": 420,
                    "props": {"title": "DISK 90% FULL RESCUE", "value": 90, "max": 100, "unit": "%", "status_text": "LOWER retention.ms -> PURGE OLD SEGMENTS", "accent": "#E11D2E"},
                    "ann": {"shape": "circle", "label": "RESCUE"}
                }),
                ("288_4_step_triage.png", 19.6, 26.7, {
                    "type": "domino_chain", "height": 380,
                    "props": {"title": "4-STEP INCIDENT TRIAGE", "steps": ["1. BRAIN/QUORUM", "2. URP", "3. DISK/CACHE", "4. LAG"], "accent": "#FACC15"}
                }),
                ("289_the_4_epochs.png", 26.7, 33.0, {
                    "type": "org_chart_hierarchy", "height": 460,
                    "props": {"title": "THE 4 ZOMBIE-KILLER EPOCHS", "root": "EPOCH FENCING", "children": "CONTROLLER,LEADER,GROUP,PRODUCER"}
                }),
                ("290_3_offset_pointers.png", 33.0, 39.1, {
                    "type": "formula_chalkboard", "height": 430,
                    "props": {"title": "THE GOLDEN OFFSET RULE", "equation": "LSO <= HW <= LEO", "steps": ["01  LSO: Last Stable Offset (read_committed)", "02  HW: High Watermark (replicated)", "03  LEO: Log End Offset (leader tail)"], "accent": "#10B981"},
                    "ann": {"shape": "box", "label": "GOLDEN"}
                }),
                ("291_producer_presets.png", 39.1, 46.5, {
                    "type": "split_versus_card", "height": 420,
                    "props": {"left_kicker": "SPEED / THROUGHPUT", "left_title": "ZSTD · LZ4", "left_copy": "zstd for max ratio, lz4 for lowest latency.", "right_kicker": "ZERO DATA LOSS", "right_title": "acks=all", "right_copy": "Combined with idempotence & linger tuning.", "badge": "CFG", "accent": "#38BDF8"}
                }),
                ("292_consumer_presets.png", 46.5, 53.7, {
                    "type": "blueprint_exploded_layers", "height": 440,
                    "props": {"title": "PRODUCTION CONSUMER PRESET", "layers": "KIP-848 GROUP PROTOCOL,STATIC group.instance.id,MANUAL COMMIT + DLT"}
                }),
                ("293_broker_presets.png", 53.7, 61.3, {
                    "type": "receipt_ledger_roll", "height": 480,
                    "props": {"title": "BROKER GOLD PRESET", "ref": "KAFKA 4.0", "rows": [
                        {"label": "Metadata Mode", "value": "Dedicated KRaft"},
                        {"label": "Memory Cache", "value": "Large Page Cache"},
                        {"label": "Replication", "value": "RF=3 · min.isr=2"},
                    ], "total_label": "DURABILITY", "total_value": "PROD READY", "accent": "#10B981"}
                }),
                ("294_quickbite_complete.png", 61.3, 68.0, {
                    "type": "sankey_money_flow", "height": 430,
                    "props": {"title": "QUICKBITE COMPLETE TOPOLOGY", "source": "Checkout", "flows": "5 Teams:85,DLT Safety:15"}
                }),
                ("295_25ms_end_to_end.png", 68.0, 74.1, {
                    "type": "stat_odometer_counter", "height": 380,
                    "props": {"variant": "dark", "label": "END-TO-END LATENCY", "prefix": "", "suffix": " ms", "decimals": 0, "caption": "Phone tap -> Kitchen display", "_v0": 120, "_v1": 25},
                    "ann": {"shape": "circle", "label": "25 ms"}
                }),
                ("296_kafka_4_0_ready.png", 74.1, 81.9, {
                    "type": "stamp_seal_badge", "height": 410,
                    "props": {"text": "KAFKA 4.0 READY", "subtext": "NO ZOOKEEPER · KRAFT · JAVA 17 · KIP-848", "color": "emerald", "shape": "rect"}
                }),
                ("297_10_invariants.png", 81.9, 86.2, {
                    "type": "torn_paper_headline", "height": 380,
                    "props": {"variant": "light", "label": "ZERO DOWNTIME", "headline": "10 SAFETY INVARIANTS", "subline": "Every QuickBite failure mode guarded by design."}
                }),
                ("298_1m_events_sec.png", 86.2, 91.2, {
                    "type": "bar_chart_race", "height": 430,
                    "props": {"title": "HORIZONTAL SCALE CEILING", "unit": "K/s", "decimals": 0, "bars": [
                        {"label": "Single Broker", "value": 250},
                        {"label": "4-Broker Cluster", "value": 1000, "highlight": True},
                    ]}
                }),
                ("299_zero_loss_scorecard.png", 91.2, 99.2, {
                    "type": "ratio_split_meter", "height": 380,
                    "props": {"title": "FINAL SCORECARD · 0 LOSS · 0 DUP · 0 FREEZE", "left_label": "PIZZAS DELIVERED (100%)", "right_label": "ERRORS", "left_pct": 100}
                }),
                ("300_kafka_4_0_mastered.png", 99.2, 106.4, {
                    "type": "kinetic_title_stamp", "height": 390,
                    "props": {"chapter_num": "EP03 COMPLETE", "headline": "KAFKA 4.0.0 MASTERED", "highlight_x": "A -> Z", "subtitle": "From 5 tangled wires to 1M events/sec.", "accent": "#10B981"}
                }),
            ],
        },
    ]


def verify_chunk_invariants(ch_spec: dict[str, Any], sb: dict[str, Any]) -> None:
    meta = sb["meta"]
    assert meta["width"] == 1920 and meta["height"] == 1080
    assert meta["fps"] == 30
    assert meta["tableTilt"] == 2
    assert meta["theme"] == "obsidian"
    assert meta["background"] == "#080709"
    assert meta["world_width"] <= 8192 and meta["world_height"] <= 8192
    assert abs(meta["duration"] * meta["fps"] - round(meta["duration"] * meta["fps"])) < 1e-6

    ch = sb["chapters"][0]
    items = ch["items"]
    exempt_types = {"sticker", "die_cut_sticker_frame", "price_tag", "price_tag_drop", "wallet_slot"}
    fast_card_styles = {
        "stamp", "popup_hinge", "map_unfold", "tear_extract", "slide_in",
        "tape_down", "unroll", "pop", "paper_riffle", "pin_anchor", "ticker_feed",
    }

    prev_style = None
    prev_non_exempt_type = None
    sticker_styles: list[str] = []
    sticker_exits: list[str] = []

    for idx, it in enumerate(items):
        es = it["enter"]["style"]
        edur = float(it["enter"]["duration"])
        it_type = it["type"]

        # No adjacent items in ch["items"] share enter.style
        assert prev_style != es, f"{ch['id']} {it['id']}: adjacent enter.style {es}"
        prev_style = es

        # No adjacent non-exempt items share type
        if it_type not in exempt_types:
            assert prev_non_exempt_type != it_type, f"{ch['id']} {it['id']}: adjacent type {it_type}"
            prev_non_exempt_type = it_type
        else:
            prev_non_exempt_type = None

        if it_type == "die_cut_sticker_frame":
            sticker_styles.append(es)
            if "exit" in it:
                sticker_exits.append(it["exit"]["style"])
        elif it_type == "sketch_annotation":
            assert int(it["z_index"]) >= 60, f"{ch['id']} {it['id']}: sketch_annotation z_index < 60"
        else:
            # Right-side card rules
            assert not it["enter"].get("lensCover"), f"{ch['id']} {it['id']}: lensCover forbidden on right card"
            assert es in fast_card_styles, f"{ch['id']} {it['id']}: invalid card enter style {es}"
            assert edur <= 1.4, f"{ch['id']} {it['id']}: card enter duration {edur} > 1.4"
            assert int(it["width"]) == 810
            assert 360 <= int(it["height"]) <= 580

        if "exit_at" in it:
            assert it["enter_at"] + edur <= it["exit_at"] - 0.2 + 1e-6, (
                f"{ch['id']} {it['id']}: enter_at({it['enter_at']})+dur({edur}) > exit_at({it['exit_at']})-0.2"
            )

        if it_type == "stat_odometer_counter":
            for k in it["keys"]:
                assert k["t"] >= it["enter_at"], f"{ch['id']} {it['id']}: odometer key t={k['t']} < enter_at={it['enter_at']}"

        if it_type == "sankey_money_flow":
            assert len(it["source"]) <= 8, f"{ch['id']} {it['id']}: sankey source > 8 chars"
            assert len(it["flows"].split(",")) <= 4, f"{ch['id']} {it['id']}: sankey flows > 4"
            assert int(it["height"]) >= 380

    # No 3 consecutive stickers share enter or exit style
    for arr, label in ((sticker_styles, "sticker enter"), (sticker_exits, "sticker exit")):
        for i in range(len(arr) - 2):
            assert not (arr[i] == arr[i + 1] == arr[i + 2]), f"{ch['id']}: 3 consecutive {label} style {arr[i]}"

    # Final station items omit exit_at
    last_cx, last_cy = serpentine_coords(len(ch_spec["stations"]))[-1]
    last_items = [it for it in items if it["y"] == last_cy and abs(it["x"] - (last_cx - 460)) < 1000]
    for it in last_items:
        assert "exit_at" not in it, f"{ch['id']} {it['id']}: final station item must omit exit_at"


def build_chunk(ch_spec: dict[str, Any]) -> dict[str, Any]:
    stations = ch_spec["stations"]
    coords = serpentine_coords(len(stations))
    max_cy = max(cy for _, cy in coords)
    world_height = min(8192, max_cy + 650)

    items: list[dict[str, Any]] = []
    camera: list[dict[str, Any]] = []

    prev_global_style: str | None = None
    prev_card_type: str | None = None
    prev_sticker_enter_idx = -1
    prev_sticker_exit_idx = -1
    prev_card_enter_idx = -1
    prev_card_exit_idx = -1

    for idx, (st_tuple, (cx, cy)) in enumerate(zip(stations, coords)):
        sticker_file, t_start, t_end, card_spec = st_tuple
        is_final = (idx == len(stations) - 1)
        dur = t_end - t_start
        exit_at = None if is_final else round(t_end - 0.55, 2)

        # Pick sticker enter.style distinct from prev_global_style and previous sticker
        s_idx = (idx + 1) % len(STICKER_ENTER_STYLES)
        for _ in range(len(STICKER_ENTER_STYLES)):
            cand = STICKER_ENTER_STYLES[s_idx]
            if cand != prev_global_style and s_idx != prev_sticker_enter_idx:
                if cand == "feather_drop" and dur < 5.2:
                    s_idx = (s_idx + 1) % len(STICKER_ENTER_STYLES)
                    continue
                break
            s_idx = (s_idx + 1) % len(STICKER_ENTER_STYLES)
        sticker_enter_style = STICKER_ENTER_STYLES[s_idx]
        prev_sticker_enter_idx = s_idx

        se_idx = idx % len(STICKER_EXIT_STYLES)
        if se_idx == prev_sticker_exit_idx:
            se_idx = (se_idx + 1) % len(STICKER_EXIT_STYLES)
        sticker_exit_style = STICKER_EXIT_STYLES[se_idx]
        prev_sticker_exit_idx = se_idx

        orig_w, orig_h = STICKER_SIZES[sticker_file]
        st_w, st_h = fit_sticker(orig_w, orig_h)
        st_enter_at = round(t_start + (0.2 if idx == 0 else 0.15), 2)
        if sticker_enter_style == "feather_drop":
            st_enter_obj: dict[str, Any] = {
                "style": "feather_drop",
                "duration": round(min(2.1, max(1.5, dur * 0.30)), 2),
                "lensCover": True,
                "approachEnd": 0.58,
            }
        else:
            st_enter_obj = {
                "style": sticker_enter_style,
                "duration": round(min(1.25, max(0.75, dur * 0.24)), 2),
            }

        st_item: dict[str, Any] = {
            "id": f"s{idx + 1:03d}_sticker",
            "type": "die_cut_sticker_frame",
            "src": f"media/stickers_hd/{sticker_file}",
            "x": cx - 460,
            "y": cy,
            "width": st_w,
            "height": st_h,
            "rest_rotate": 0,
            "z_index": 30,
            "enter_at": st_enter_at,
            "enter": st_enter_obj,
            "breeze": True,
            "sfx": STICKER_SFXS[idx % len(STICKER_SFXS)],
        }
        if exit_at is not None:
            st_item["exit_at"] = exit_at
            st_item["exit"] = {"style": sticker_exit_style, "duration": 0.45}

        items.append(st_item)
        prev_global_style = sticker_enter_style

        # Optional sketch_annotation placed between sticker and right card
        ann_spec = card_spec.get("ann")
        if ann_spec:
            ann_enter_at = round(st_enter_at + min(1.5, max(0.75, dur * 0.32)), 2)
            ann_style = "pop" if prev_global_style != "pop" else "pin_anchor"
            ann_item: dict[str, Any] = {
                "id": f"s{idx + 1:03d}_ann",
                "type": "sketch_annotation",
                "shape": ann_spec["shape"],
                "color": "#E11D2E",
                "stroke_width": 8,
                "draw_duration": 0.7,
                "label": ann_spec["label"],
                "seed": 17 + idx * 7,
                "x": cx - 460,
                "y": cy,
                "width": st_w + 30,
                "height": st_h + 24,
                "rest_rotate": 0,
                "z_index": 60,
                "enter_at": ann_enter_at,
                "enter": {"style": ann_style, "duration": 0.45},
                "sfx": "marker_swipe",
            }
            if exit_at is not None:
                ann_item["exit_at"] = exit_at
                ann_item["exit"] = {"style": "fade", "duration": 0.35}
            items.append(ann_item)
            prev_global_style = ann_style

        # Right card: ensure enter.style != prev_global_style and type != prev_card_type
        assert card_spec["type"] != prev_card_type, f"{ch_spec['id']} station {idx}: repeated card type {card_spec['type']}"
        prev_card_type = card_spec["type"]

        c_idx = (idx * 3 + 2) % len(CARD_ENTER_STYLES)
        for _ in range(len(CARD_ENTER_STYLES)):
            cand = CARD_ENTER_STYLES[c_idx]
            if cand != prev_global_style and c_idx != prev_card_enter_idx:
                break
            c_idx = (c_idx + 1) % len(CARD_ENTER_STYLES)
        card_enter_style = CARD_ENTER_STYLES[c_idx]
        prev_card_enter_idx = c_idx

        ce_idx = (idx + 2) % len(CARD_EXIT_STYLES)
        if ce_idx == prev_card_exit_idx:
            ce_idx = (ce_idx + 1) % len(CARD_EXIT_STYLES)
        card_exit_style = CARD_EXIT_STYLES[ce_idx]
        prev_card_exit_idx = ce_idx

        card_item = build_station_card(
            station_idx=idx + 1,
            t_start=t_start,
            t_end=t_end,
            is_final=is_final,
            card_spec=card_spec,
            cx=cx,
            cy=cy,
            enter_style=card_enter_style,
            exit_style=card_exit_style,
            sfx=CARD_SFXS[idx % len(CARD_SFXS)],
        )
        items.append(card_item)
        prev_global_style = card_enter_style

        # Camera keyframes for station
        if idx == 0:
            camera.append({"t": 0.0, "x": cx, "y": cy, "zoom": 1.0, "drift": 0.14, "driftMode": "handheld"})
        else:
            ease_name, arc_y = PAN_EASES[(idx - 1) % len(PAN_EASES)]
            kf: dict[str, Any] = {
                "t": round(t_start + 0.1, 1),
                "x": cx,
                "y": cy,
                "zoom": 1.0,
                "ease": ease_name,
                "drift": 0.14,
                "driftMode": "handheld",
            }
            if arc_y is not None:
                kf["arcY"] = arc_y
            camera.append(kf)

        hold_t = ch_spec["dur"] if is_final else round(t_end - 0.5, 1)
        camera.append({
            "t": hold_t,
            "x": cx,
            "y": cy,
            "zoom": 1.02,
            "ease": "slow_creep_in",
            "drift": 0.14,
            "driftMode": "handheld",
        })

    sb = {
        "meta": {
            "title": f"EP03 Kafka 4.0 {ch_spec['id'].upper()} — {ch_spec['title']}",
            "width": 1920,
            "height": 1080,
            "fps": FPS,
            "duration": ch_spec["dur"],
            "world_width": 8100,
            "world_height": world_height,
            "tableTilt": 2,
            "theme": "obsidian",
            "background": "#080709",
            "sfx_gain_db": -24.0,
        },
        "chapters": [
            {
                "id": ch_spec["id"],
                "title": ch_spec["title"],
                "mood": ch_spec["mood"],
                "duration": ch_spec["dur"],
                "items": items,
                "camera": camera,
                "actions": [],
                "cutaways": [],
            }
        ],
    }
    verify_chunk_invariants(ch_spec, sb)
    return sb


def main() -> None:
    specs = ch_data()
    for ch_spec in specs:
        sb = build_chunk(ch_spec)
        out_path = ENG_EP / ch_spec["filename"]
        out_path.write_text(json.dumps(sb, indent=2, ensure_ascii=False), encoding="utf-8")
        ch = sb["chapters"][0]
        print(
            f"Wrote {out_path.name}: dur={sb['meta']['duration']}s "
            f"({round(sb['meta']['duration'] * FPS)} frames), "
            f"stations={len(ch_spec['stations'])}, items={len(ch['items'])}, cam={len(ch['camera'])}"
        )


if __name__ == "__main__":
    main()
