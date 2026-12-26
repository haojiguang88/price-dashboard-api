import { DEFAULT_SELF_COGNITION_PROFILE } from "../services/selfCognitionProfileService";
import {
  CSHRICH_ELECTRONICS_SOURCE_KEY,
  CSHRICH_SEEDED_TOP_CATEGORIES
} from "../constants/electronicsCategories";
import {
  ELEPHANT_WINE_CATALOG,
  ELEPHANT_WINE_CATEGORY_NAME,
  ELEPHANT_WINE_SNAPSHOT_DATE,
  ELEPHANT_WINE_SOURCE_KEY,
  ELEPHANT_WINE_SOURCE_NAME
} from "../constants/elephantWineCatalog";
import {
  YOUPIN_CS2_CATALOG,
  YOUPIN_CS2_CATALOG_EXTERNAL_KEYS,
  YOUPIN_CS2_CATEGORY_NAME,
  YOUPIN_CS2_RETIRED_CATALOG,
  YOUPIN_CS2_SOURCE_KEY,
  YOUPIN_CS2_SOURCE_NAME,
  YOUPIN_CS2_TASK_KEY,
  type YoupinCs2CatalogItem
} from "../constants/youpinCs2Catalog";

// 迁移管理模块

interface Migration {
  id: string;
  name: string;
  sql?: string;
  run?: (db: any) => Promise<void>;
}

// 迁移列表
const migrations: Migration[] = [
{
    id: '20260416_001',
    name: 'Create record tables',
    sql: `
      -- 事件记录表
      CREATE TABLE IF NOT EXISTS event_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        track TEXT NOT NULL,
        event_date TEXT NOT NULL,
        event_type TEXT,
        description TEXT,
        related_object TEXT,
        impact TEXT,
        source TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 观点记录表
      CREATE TABLE IF NOT EXISTS opinion_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        track TEXT NOT NULL,
        person_name TEXT,
        source_platform TEXT,
        opinion_date TEXT,
        validation_status TEXT,
        summary_result TEXT,
        original_opinion TEXT,
        judgment_basis TEXT,
        my_interpretation TEXT,
        validation_result TEXT,
        validation_note TEXT,
        validation_date TEXT,
        person_observation TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 错过项目复盘表
      CREATE TABLE IF NOT EXISTS missed_projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        track TEXT NOT NULL,
        project_name TEXT,
        source TEXT,
        review_date TEXT,
        miss_type TEXT,
        signal TEXT,
        reason TEXT,
        trend TEXT,
        exposed_problem TEXT,
        extracted_lesson TEXT,
        summary_conclusion TEXT,
        short_lesson TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 买卖复盘表
      CREATE TABLE IF NOT EXISTS business_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        track TEXT NOT NULL,
        project_name TEXT,
        review_date TEXT,
        result_type TEXT,
        summary_conclusion TEXT,
        background TEXT,
        judgment_at_that_time TEXT,
        action_at_that_time TEXT,
        later_outcome TEXT,
        root_cause_type TEXT,
        exposed_problem TEXT,
        extracted_lesson TEXT,
        short_lesson TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 挂树案例表
      CREATE TABLE IF NOT EXISTS tree_hanging_cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        track TEXT NOT NULL,
        project_name TEXT,
        review_date TEXT,
        tree_type TEXT,
        summary_conclusion TEXT,
        background TEXT,
        judgment_at_that_time TEXT,
        action_at_that_time TEXT,
        later_outcome TEXT,
        root_cause_type TEXT,
        exposed_problem TEXT,
        extracted_lesson TEXT,
        short_lesson TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 行情复盘表
      CREATE TABLE IF NOT EXISTS market_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        track TEXT NOT NULL,
        project_name TEXT,
        review_date TEXT,
        market_type_preset TEXT,
        market_type_custom TEXT,
        summary_conclusion TEXT,
        short_lesson TEXT,
        background TEXT,
        market_start TEXT,
        market_evolution TEXT,
        key_turning_points TEXT,
        later_outcome TEXT,
        exposed_problem TEXT,
        extracted_lesson TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 规则经验表
      CREATE TABLE IF NOT EXISTS rule_experiences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        type TEXT,
        track TEXT,
        source_case TEXT,
        core_content TEXT,
        summary_conclusion TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
{
    id: '20260417_001',
    name: 'Create original price records table',
    sql: `
      -- 原始价格历史表
      CREATE TABLE IF NOT EXISTS original_price_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        track TEXT NOT NULL,
        project_name TEXT NOT NULL,
        variant_name TEXT,
        original_price REAL NOT NULL,
        effective_date TEXT NOT NULL,
        source TEXT,
        reason TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
{
    id: '20260417_002',
    name: 'Update original price records table to use master data',
    sql: `
      -- 创建新表
      CREATE TABLE IF NOT EXISTS original_price_records_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL,
        category_name TEXT NOT NULL,
        object_id INTEGER NOT NULL,
        object_name TEXT NOT NULL,
        variant_id INTEGER,
        variant_name TEXT,
        original_price REAL NOT NULL,
        effective_date TEXT NOT NULL,
        source TEXT,
        reason TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 删除旧表
      DROP TABLE IF EXISTS original_price_records;
      
      -- 重命名新表
      ALTER TABLE original_price_records_new RENAME TO original_price_records;
    `
  },
{
    id: '20260418_001',
    name: 'Create annual plans tables',
    sql: `
      -- 年度计划主表
      CREATE TABLE IF NOT EXISTS annual_plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        year INTEGER NOT NULL,
        title TEXT NOT NULL,
        core_goal TEXT,
        overall_strategy TEXT,
        capital_principle TEXT,
        execution_principle TEXT,
        risk_note TEXT,
        status TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 年度计划子项表
      CREATE TABLE IF NOT EXISTS annual_plan_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        plan_id INTEGER NOT NULL,
        category TEXT,
        object_name TEXT,
        role_type TEXT,
        action_type TEXT,
        reason TEXT,
        position_rule TEXT,
        exit_rule TEXT,
        priority_order INTEGER,
        status TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plan_id) REFERENCES annual_plans (id)
      );
    `
  },
{
    id: '20260418_002',
    name: 'Add annual plan item changes table and fields',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'annual_plan_items', 'downgrade_reason', 'TEXT');
      await ensureMigrationColumn(db, 'annual_plan_items', 'resume_condition', 'TEXT');
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS annual_plan_item_changes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        plan_item_id INTEGER NOT NULL,
        change_date TEXT NOT NULL,
        change_type TEXT,
        old_role_type TEXT,
        new_role_type TEXT,
        old_action_type TEXT,
        new_action_type TEXT,
        old_status TEXT,
        new_status TEXT,
        change_reason TEXT,
        trigger_condition TEXT,
        evidence_note TEXT,
        decision_note TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plan_item_id) REFERENCES annual_plan_items (id)
      );
      `);
    }
  },
{
    id: '20260418_003',
    name: 'Reconstruct annual plans tables',
    sql: `
      -- 删除旧表
      DROP TABLE IF EXISTS annual_plan_item_changes;
      DROP TABLE IF EXISTS annual_plan_items;
      DROP TABLE IF EXISTS annual_plans;
      
      -- 年度计划主表
      CREATE TABLE IF NOT EXISTS annual_plans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        year INTEGER NOT NULL,
        title TEXT NOT NULL,
        core_goal TEXT,
        overall_strategy TEXT,
        capital_principle TEXT,
        execution_principle TEXT,
        market_background TEXT,
        risk_note TEXT,
        status TEXT,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      
      -- 年度计划子项表
      CREATE TABLE IF NOT EXISTS annual_plan_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        plan_id INTEGER NOT NULL,
        scope_type TEXT,
        category TEXT,
        object_name TEXT,
        current_role TEXT,
        current_action TEXT,
        current_status TEXT,
        thesis TEXT,
        current_reason TEXT,
        position_rule TEXT,
        exit_rule TEXT,
        downgrade_reason TEXT,
        resume_condition TEXT,
        priority_order INTEGER,
        note TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plan_id) REFERENCES annual_plans (id)
      );
      
      -- 年度计划调整记录表
      CREATE TABLE IF NOT EXISTS annual_plan_item_changes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        plan_item_id INTEGER NOT NULL,
        change_date TEXT NOT NULL,
        change_type TEXT,
        old_role TEXT,
        new_role TEXT,
        old_action TEXT,
        new_action TEXT,
        old_status TEXT,
        new_status TEXT,
        reason TEXT,
        trigger_condition TEXT,
        evidence_note TEXT,
        decision_note TEXT,
        next_action TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plan_item_id) REFERENCES annual_plan_items (id)
      );
    `
  },
{
    id: '20260423_001',
    name: 'Add ended_position_id to sell_records',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'sell_records', 'ended_position_id', 'INTEGER');
    }
  },
{
    id: '20260424_001',
    name: 'Create monitor rules table',
    sql: `
      -- 监控规则表
      CREATE TABLE IF NOT EXISTS monitor_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rule_code TEXT NOT NULL UNIQUE,
        rule_name TEXT NOT NULL,
        rule_type TEXT NOT NULL,
        scope_type TEXT NOT NULL,
        scope_id INTEGER NULL,
        params_json TEXT NOT NULL,
        action_text TEXT NULL,
        description TEXT NULL,
        status TEXT NOT NULL DEFAULT 'enabled',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
{
    id: '20260425_001',
    name: 'Create abnormal monitor reads table',
    sql: `
      -- 异动监控已读表
      CREATE TABLE IF NOT EXISTS abnormal_monitor_reads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        read_key TEXT NOT NULL UNIQUE,
        target_type TEXT NOT NULL,
        category_name TEXT,
        object_name TEXT,
        variant_name TEXT,
        rule_code TEXT NOT NULL,
        effective_date TEXT NOT NULL,
        read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
{
    id: '20260425_001_seed_historical_rules',
    name: 'Seed global historical high/low monitor rules',
    sql: `
      INSERT INTO monitor_rules (
        rule_code, rule_name, rule_type, scope_type, scope_id,
        params_json, action_text, description, status, created_at, updated_at
      )
      SELECT
        'HIST_HIGH',
        '历史新高',
        'historical_new_high',
        'global',
        NULL,
        '{"scope":"all_history"}',
        '创历史新高，标记为强关注；不要机械追高，结合趋势和风险区判断。',
        '按该标的全部本地历史价格记录计算，最新价高于历史全部旧价格时触发。',
        'enabled',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      WHERE NOT EXISTS (
        SELECT 1 FROM monitor_rules
        WHERE rule_type = 'historical_new_high' AND scope_type = 'global'
      );

      INSERT INTO monitor_rules (
        rule_code, rule_name, rule_type, scope_type, scope_id,
        params_json, action_text, description, status, created_at, updated_at
      )
      SELECT
        'HIST_LOW',
        '历史新低',
        'historical_new_low',
        'global',
        NULL,
        '{"scope":"all_history"}',
        '创历史新低，标记为风险提醒；不抄底，等待结构修复。',
        '按该标的全部本地历史价格记录计算，最新价低于历史全部旧价格时触发。',
        'enabled',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      WHERE NOT EXISTS (
        SELECT 1 FROM monitor_rules
        WHERE rule_type = 'historical_new_low' AND scope_type = 'global'
      );
    `
  },
{
    id: '20260425_002',
    name: 'Add source_id to positions table',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'positions', 'source_id', 'TEXT');
    }
  },
{
    id: '20260501_007',
    name: 'Create task center tables',
    sql: `
      -- 任务中心：统一管理生意系统定时任务
      CREATE TABLE IF NOT EXISTS task_center_tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        domain TEXT NOT NULL,
        task_type TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 0,
        schedule_time TEXT NOT NULL DEFAULT '16:00',
        schedule_days TEXT NOT NULL DEFAULT 'work_days',
        priority INTEGER NOT NULL DEFAULT 50,
        config_json TEXT,
        last_status TEXT NOT NULL DEFAULT 'pending',
        last_message TEXT,
        last_run_at TEXT,
        next_run_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS task_center_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        task_key TEXT NOT NULL,
        trigger_type TEXT NOT NULL,
        status TEXT NOT NULL,
        message TEXT,
        result_json TEXT,
        started_at TEXT NOT NULL,
        finished_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_task_center_tasks_enabled
      ON task_center_tasks(enabled, schedule_time);

      CREATE INDEX IF NOT EXISTS idx_task_center_runs_task
      ON task_center_runs(task_id, started_at);

    `
  },
{
    id: '20260507_001',
    name: 'Create analysis annotations',
    sql: `
      CREATE TABLE IF NOT EXISTS analysis_annotations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        module TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_key TEXT NOT NULL,
        annotation_key TEXT NOT NULL,
        annotation_value TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(module, entity_type, entity_key, annotation_key)
      );

      CREATE INDEX IF NOT EXISTS idx_analysis_annotations_scope
      ON analysis_annotations(module, entity_type, annotation_key);
    `
  },
{
    id: '20260507_002',
    name: 'Create audit logs',
    sql: `
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        module TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        status TEXT NOT NULL,
        detail TEXT,
        entity_id TEXT,
        path TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp
      ON audit_logs(timestamp DESC);

      CREATE INDEX IF NOT EXISTS idx_audit_logs_module
      ON audit_logs(module, action, status);
    `
  },
{
    id: '20260507_003',
    name: 'Create user preferences',
    sql: `
      CREATE TABLE IF NOT EXISTS user_preferences (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_key TEXT NOT NULL DEFAULT 'default',
        preference_key TEXT NOT NULL,
        preference_value TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_key, preference_key)
      );

      CREATE INDEX IF NOT EXISTS idx_user_preferences_user_key
      ON user_preferences(user_key, preference_key);
    `
  },
{
    id: '20260507_004',
    name: 'Create rejected opportunities',
    sql: `
      CREATE TABLE IF NOT EXISTS rejected_opportunities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        track TEXT,
        project_name TEXT,
        related_object TEXT,
        decision_date TEXT NOT NULL,
        decision_stage TEXT NOT NULL DEFAULT 'actively_rejected',
        risk_result TEXT,
        rejection_reason TEXT NOT NULL,
        information_snapshot TEXT,
        risk_rules_snapshot TEXT,
        risk_tolerance TEXT,
        execution_consistency TEXT,
        decision_quality TEXT NOT NULL DEFAULT 'valid',
        later_status TEXT NOT NULL DEFAULT 'not_tracked',
        later_summary TEXT,
        review_link TEXT,
        note TEXT,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_rejected_opportunities_decision_date
      ON rejected_opportunities(decision_date DESC);

      CREATE INDEX IF NOT EXISTS idx_rejected_opportunities_status
      ON rejected_opportunities(track, decision_quality, later_status);
    `
  },
{
    id: '20260507_006',
    name: 'Link risk control records',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'risk_check_records'))) return;
      await ensureMigrationColumn(db, 'risk_check_records', 'parent_record_id', 'INTEGER');
      await dbExec(db, `
        CREATE INDEX IF NOT EXISTS idx_risk_check_records_parent_record_id
        ON risk_check_records(parent_record_id);
      `);
    }
  },
{
    id: '20260512_002',
    name: 'Create product supply events',
    sql: `
      CREATE TABLE IF NOT EXISTS product_supply_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_name TEXT NOT NULL,
        event_date TEXT NOT NULL,
        event_date_label TEXT,
        event_type TEXT NOT NULL,
        channel_region TEXT,
        countdown_status TEXT NOT NULL DEFAULT '未记录',
        scale_note TEXT,
        date_certainty TEXT NOT NULL DEFAULT 'confirmed',
        participation_scope TEXT NOT NULL DEFAULT 'normal',
        source_note TEXT,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(product_name, event_date, event_type, channel_region)
      );

      CREATE INDEX IF NOT EXISTS idx_product_supply_events_product
      ON product_supply_events(product_name, event_date);

      CREATE INDEX IF NOT EXISTS idx_product_supply_events_event_date
      ON product_supply_events(event_date DESC);

      INSERT OR IGNORE INTO product_supply_events (
        product_name, event_date, event_date_label, event_type, channel_region,
        countdown_status, scale_note, date_certainty, participation_scope, source_note
      ) VALUES
        ('白裙子', '2024-03-08', '2024-03-08', '首发', '小程序送到家', '未记录', '单价159', 'confirmed', 'normal', '用户迁移样板'),
        ('白裙子', '2025-10-12', '2025-10-12', '补货', '新加坡、泰国', '未记录', '天量', 'confirmed', 'normal', '用户迁移样板'),
        ('大春花', '2024-03-08', '2024-03-08', '首发', '小程序送到家', '未记录', '单价499', 'confirmed', 'normal', '用户迁移样板'),
        ('大春花', '2025-10-12', '2025-10-12', '补货', '新加坡、泰国', '未记录', '天量', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2025-01-20', '2025-01-20', '首次记录/供给', '小程序送到家', '未记录', '单价399/99', 'confirmed', 'normal', '按迁移注意，暂不强写首发'),
        ('大小甜心', '2025-02-20', '2025-02-20', '补货', '小程序送到家', '未记录', '距上次31天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2025-03-27', '2025-03-27', '补货', '小程序送到家', '未记录', '距上次35天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2025-04-17', '2025-04-17', '补货', '小程序送到家', '未记录', '距上次21天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2025-05-13', '2025-05-13', '补货', '小程序送到家', '未记录', '距上次26天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2025-05-28', '2025-05-28', '补货', '小程序送到家', '未记录', '距上次15天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2025-10-12', '2025-10-12', '补货', '新加坡、泰国', '未记录', '天量，距上次137天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2025-12-25', '2025-12-25', '补货', '小程序送到家', '未记录', '距上次74天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2026-01-19', '2026-01-19', '补货', '小程序送到家', '未记录', '距上次25天', 'confirmed', 'normal', '用户迁移样板'),
        ('大小甜心', '2026-02-03', '2026-02-03', '补货', '小程序送到家', '未记录', '距上次15天，春节前补货', 'confirmed', 'normal', '用户迁移样板'),
        ('毛球mokoko', '2025-10-09', '2025-10-09', '首发', '小程序送到家', '未记录', '单价199', 'confirmed', 'normal', '用户迁移样板'),
        ('毛球mokoko', '2025-10-12', '2025-10-12', '补货', '新加坡、泰国', '未记录', '天量，距首发3天', 'confirmed', 'normal', '用户迁移样板'),
        ('毛球mokoko', '2025-12-25', '2025-12-25左右', '补货', '国内', '未记录', '日期不完全确定，按回忆暂记', 'estimated', 'normal', '日期不完全确定'),
        ('晒晒', '2025-08-21', '2025-08-21', '首发', '小程序送到家', '未记录', '单价199', 'confirmed', 'normal', '用户迁移样板'),
        ('晒晒', '2025-10-12', '2025-10-12', '补货', '新加坡、泰国', '未记录', '天量，距首发52天', 'confirmed', 'normal', '用户迁移样板'),
        ('闪闪', '2024-11-28', '2024-11-28', '首发', '小程序送到家', '未记录', '单价159', 'confirmed', 'normal', '用户迁移样板'),
        ('闪闪', '2025-10-12', '2025-10-12', '补货', '新加坡、泰国', '未记录', '天量，距首发318天；中间国内是否补过不确定', 'confirmed', 'normal', '中间国内补货未确认'),
        ('圣诞mokoko', '2025-10-27', '2025-10-27', '首发/节日前供给', '小程序送到家', '未记录', '单价199，节日附近补', 'confirmed', 'normal', '用户迁移样板'),
        ('圣诞mokoko', '2025-11-01', '2025-11-01', '补货', '小程序送到家', '未记录', '距上次4天', 'confirmed', 'normal', '用户迁移样板'),
        ('醒醒', '2026-03-05', '2026-03-05', '首发', '小程序送到家', '未记录', '发售价499', 'confirmed', 'normal', '用户迁移样板'),
        ('醒醒', '2026-03-18', '2026-03-18', '补货', '国内送到家', '无倒计时', '突袭补货', 'confirmed', 'normal', '用户迁移样板'),
        ('醒醒', '2026-04-23T10:00:00', '2026-04-23 10:00', '补货', '国内送到家', '有倒计时', '量暂时看不出来', 'confirmed', 'normal', '用户迁移样板'),
        ('mokoko美人鱼', '2026-04-29', '2026-04-29', '首发', '送到家', '有倒计时', '量不大；低开后被人为拉盘暴涨', 'confirmed', 'record_only', '当前只记录，不参与买卖判断'),
        ('mokoko美人鱼', '2026-05-10', '2026-05-10', '补货', '送到家', '有倒计时', '量不大；补后价格被砸下去；当前只记录不参与', 'confirmed', 'record_only', '当前只记录，不参与买卖判断');
    `
  },
{
    id: '20260512_003',
    name: 'Create product supply products',
    sql: `
      CREATE TABLE IF NOT EXISTS product_supply_products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_name TEXT NOT NULL UNIQUE,
        product_note TEXT,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_product_supply_products_name
      ON product_supply_products(product_name);

      INSERT OR IGNORE INTO product_supply_products (product_name, product_note)
      SELECT DISTINCT product_name, '由补货时间线历史事件自动生成'
      FROM product_supply_events
      WHERE is_deleted = 0;
    `
  },
{
    id: '20260515_003_rejected_opportunity_review_category',
    name: 'Add review category to rejected opportunities',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'rejected_opportunities', 'review_category', "TEXT NOT NULL DEFAULT 'correct_reject'");
      await dbExec(db, `
        CREATE INDEX IF NOT EXISTS idx_rejected_opportunities_review_category
        ON rejected_opportunities(review_category, decision_quality, later_status);
      `);
    }
  },
{
    id: '20260516_002_iphone_price_task',
    name: 'Add iPhone commodity price update task',
    sql: `
      INSERT OR IGNORE INTO task_center_tasks
        (task_key, name, domain, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
      VALUES
        (
          'iphone_price_update',
          '苹果手机价格更新',
          'price',
          'iphone_price_update',
          1,
          '17:45',
          'every_day',
          33,
          '{"category":"苹果手机"}',
          'pending',
          '每天抓取德璜档口报价，仅写入系统已启用的苹果手机型号/颜色'
        );

      UPDATE task_center_tasks
      SET task_type = 'iphone_price_update',
          domain = 'price',
          schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN '17:45' ELSE schedule_time END,
          schedule_days = 'every_day',
          config_json = CASE
            WHEN config_json IS NULL OR config_json = '{}' OR config_json = '' THEN '{"category":"苹果手机"}'
            ELSE config_json
          END,
          last_message = '每天抓取德璜档口报价，仅写入系统已启用的苹果手机型号/颜色',
          updated_at = CURRENT_TIMESTAMP
      WHERE task_key = 'iphone_price_update';
    `
  },
{
    id: '20260516_003_video_game_machine_price_task',
    name: 'Add video game machine commodity price update task',
    sql: `
      INSERT OR IGNORE INTO task_center_tasks
        (task_key, name, domain, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
      VALUES
        (
          'video_game_machine_price_update',
          '游戏机价格更新',
          'price',
          'video_game_machine_price_update',
          1,
          '18:00',
          'every_day',
          34,
          '{"category":"游戏机"}',
          'pending',
          '每天抓取游戏机档口报价，仅写入系统已启用的游戏机型号'
        );

      UPDATE task_center_tasks
      SET task_type = 'video_game_machine_price_update',
          domain = 'price',
          schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN '18:00' ELSE schedule_time END,
          schedule_days = 'every_day',
          config_json = CASE
            WHEN config_json IS NULL OR config_json = '{}' OR config_json = '' THEN '{"category":"游戏机"}'
            ELSE config_json
          END,
          last_message = '每天抓取游戏机档口报价，仅写入系统已启用的游戏机型号',
          updated_at = CURRENT_TIMESTAMP
      WHERE task_key = 'video_game_machine_price_update';
    `
  },
{
    id: '20260516_004_popmart_price_task',
    name: 'Add Pop Mart commodity price update task',
    sql: `
      INSERT OR IGNORE INTO task_center_tasks
        (task_key, name, domain, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
      VALUES
        (
          'popmart_price_update',
          '泡泡玛特价格更新',
          'price',
          'popmart_price_update',
          1,
          '18:15',
          'every_day',
          35,
          '{"category":"泡泡玛特"}',
          'pending',
          '每天抓取千岛泡泡玛特价格，仅写入系统已启用且已确认映射的对象'
        );

      UPDATE task_center_tasks
      SET task_type = 'popmart_price_update',
          domain = 'price',
          schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN '18:15' ELSE schedule_time END,
          schedule_days = 'every_day',
          config_json = CASE
            WHEN config_json IS NULL OR config_json = '{}' OR config_json = '' THEN '{"category":"泡泡玛特"}'
            ELSE config_json
          END,
          last_message = '每天抓取千岛泡泡玛特价格，仅写入系统已启用且已确认映射的对象',
          updated_at = CURRENT_TIMESTAMP
      WHERE task_key = 'popmart_price_update';
    `
  },
{
    id: '20260525_003_normalize_task_timestamps',
    name: 'Normalize task center timestamps',
    run: async (db) => {
      const normalizeTimestampColumns = async (tableName: string, columnNames: string[]) => {
        const table = await dbGet<any>(
          db,
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
          [tableName]
        );
        if (!table) return;

        const columns = await dbAll<any>(db, `PRAGMA table_info(${quoteMigrationIdentifier(tableName)})`);
        const existingColumns = new Set(columns.map((column: any) => String(column.name)));
        for (const columnName of columnNames) {
          if (!existingColumns.has(columnName)) continue;
          const quotedColumn = quoteMigrationIdentifier(columnName);
          await dbRun(
            db,
            `UPDATE ${quoteMigrationIdentifier(tableName)}
             SET ${quotedColumn} = strftime('%Y-%m-%dT%H:%M:%fZ', REPLACE(REPLACE(${quotedColumn}, 'T', ' '), 'Z', ''))
             WHERE ${quotedColumn} IS NOT NULL
               AND TRIM(${quotedColumn}) != ''
               AND datetime(REPLACE(REPLACE(${quotedColumn}, 'T', ' '), 'Z', '')) IS NOT NULL
               AND (${quotedColumn} NOT LIKE '%T%' OR ${quotedColumn} NOT LIKE '%Z')`
          );
        }
      };

      await normalizeTimestampColumns('task_center_runs', ['started_at', 'finished_at', 'created_at']);
      await normalizeTimestampColumns('task_center_tasks', ['last_run_at', 'next_run_at', 'created_at', 'updated_at']);
      await dbExec(db, `
        CREATE INDEX IF NOT EXISTS idx_task_center_runs_task_started_at_normalized
        ON task_center_runs(task_key, started_at DESC, id DESC);
      `);
    }
  },
{
    id: '20260525_005_shared_table_workspaces',
    name: 'Set business workspace on task and todo tables',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS manual_todos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          priority TEXT NOT NULL,
          status TEXT NOT NULL,
          due_date TEXT,
          note TEXT,
          domain TEXT NOT NULL DEFAULT 'business',
          workspace TEXT NOT NULL DEFAULT 'business',
          track TEXT,
          type TEXT DEFAULT 'manual',
          market_type_preset TEXT DEFAULT 'standard',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await ensureMigrationColumn(db, 'task_center_tasks', 'workspace', "TEXT NOT NULL DEFAULT 'business'");
      await ensureMigrationColumn(db, 'task_center_runs', 'domain', 'TEXT');
      await ensureMigrationColumn(db, 'task_center_runs', 'workspace', "TEXT NOT NULL DEFAULT 'business'");
      await ensureMigrationColumn(db, 'manual_todos', 'domain', "TEXT NOT NULL DEFAULT 'business'");
      await ensureMigrationColumn(db, 'manual_todos', 'workspace', "TEXT NOT NULL DEFAULT 'business'");

      await dbExec(db, `
        UPDATE task_center_tasks
        SET workspace = 'business'
        WHERE workspace IS NULL OR workspace = '';

        UPDATE task_center_runs
        SET domain = COALESCE(
              NULLIF((
                SELECT t.domain
                FROM task_center_tasks t
                WHERE t.id = task_center_runs.task_id
                LIMIT 1
              ), ''),
              NULLIF(domain, ''),
              'business'
            ),
            workspace = 'business'
        WHERE EXISTS (
          SELECT 1 FROM task_center_tasks t WHERE t.id = task_center_runs.task_id
        );

        UPDATE task_center_runs
        SET domain = COALESCE(
              NULLIF((
                SELECT t.domain
                FROM task_center_tasks t
                WHERE t.task_key = task_center_runs.task_key
                LIMIT 1
              ), ''),
              NULLIF(domain, ''),
              'business'
            ),
            workspace = 'business'
        WHERE EXISTS (
          SELECT 1 FROM task_center_tasks t WHERE t.task_key = task_center_runs.task_key
        );

        UPDATE task_center_runs
        SET domain = COALESCE(NULLIF(domain, ''), 'business'),
            workspace = 'business'
        WHERE workspace IS NULL OR workspace = '';

        UPDATE manual_todos
        SET domain = COALESCE(NULLIF(domain, ''), 'business'),
            workspace = 'business'
        WHERE workspace IS NULL OR workspace = '';

        CREATE INDEX IF NOT EXISTS idx_task_center_tasks_workspace_schedule
        ON task_center_tasks(workspace, enabled, schedule_time, priority);

        CREATE INDEX IF NOT EXISTS idx_task_center_runs_workspace_started
        ON task_center_runs(workspace, started_at DESC, id DESC);

        CREATE INDEX IF NOT EXISTS idx_manual_todos_workspace_status
        ON manual_todos(workspace, status, updated_at DESC);
      `);
    }
  },
{
    id: '20260525_006_audit_log_workspaces',
    name: 'Set business workspace on audit logs',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'audit_logs', 'domain', "TEXT NOT NULL DEFAULT 'business'");
      await ensureMigrationColumn(db, 'audit_logs', 'workspace', "TEXT NOT NULL DEFAULT 'business'");

      await dbExec(db, `
        UPDATE audit_logs
        SET domain = COALESCE(NULLIF(domain, ''), 'business'),
            workspace = 'business'
        WHERE workspace IS NULL OR workspace = '';

        CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace_timestamp
        ON audit_logs(workspace, timestamp DESC, created_at DESC);
      `);
    }
  },
{
    id: '20260526_001_workspace_tags',
    name: 'Create workspace scoped tags',
    sql: `
      CREATE TABLE IF NOT EXISTS workspace_tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        domain TEXT NOT NULL DEFAULT 'business',
        workspace TEXT NOT NULL DEFAULT 'business',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(workspace, name)
      );

      CREATE INDEX IF NOT EXISTS idx_workspace_tags_workspace_name
      ON workspace_tags(workspace, name);
    `
  },
{
    id: '20260530_001_remove_non_business_task_seed_residue',
    name: 'Remove non-business task seeds from business task center',
    sql: `
      DELETE FROM task_center_runs
      WHERE task_key IN ('metals_daily_update', 'lottery_daily_update')
         OR task_id IN (
           SELECT id FROM task_center_tasks
           WHERE task_key IN ('metals_daily_update', 'lottery_daily_update')
         );

      DELETE FROM task_center_tasks
      WHERE task_key IN ('metals_daily_update', 'lottery_daily_update');
    `
  },
{
    id: '20260530_002_remove_skipped_business_migration_markers',
    name: 'Remove skipped trading migration markers from business DB',
    sql: `
      DELETE FROM migrations
      WHERE name LIKE '[skipped:business] %';
    `
  },
{
    id: '20260530_003_remove_commodity_metals_task_from_business_db',
    name: 'No-op: commodity metals task belongs to business task center',
    sql: `
      SELECT 1;
    `
  },
{
    id: '20260530_004_rename_product_supply_participation_scope',
    name: 'Rename product supply participation scope',
    run: async (db: any) => {
      const columns = await dbAll<any>(db, 'PRAGMA table_info(product_supply_events)');
      const columnNames = new Set(columns.map((column: any) => String(column.name)));
      if (columnNames.has('trading_scope') && !columnNames.has('participation_scope')) {
        await dbExec(db, 'ALTER TABLE product_supply_events RENAME COLUMN trading_scope TO participation_scope');
      } else if (!columnNames.has('participation_scope')) {
        await dbExec(db, "ALTER TABLE product_supply_events ADD COLUMN participation_scope TEXT NOT NULL DEFAULT 'normal'");
      } else if (columnNames.has('trading_scope')) {
        await dbExec(db, `
          UPDATE product_supply_events
          SET participation_scope = COALESCE(NULLIF(participation_scope, ''), trading_scope, 'normal')
          WHERE participation_scope IS NULL OR participation_scope = '';
        `);
      }

      await dbExec(db, `
        UPDATE product_supply_events
        SET source_note = REPLACE(source_note, '当前只记录不参与交易', '当前只记录，不参与买卖判断'),
            updated_at = CURRENT_TIMESTAMP
        WHERE source_note LIKE '%当前只记录不参与交易%';
      `);
    }
  },
{
    id: '20260530_005_rename_trade_reviews_to_business_reviews',
    name: 'Rename trade reviews to business reviews',
    run: async (db: any) => {
      const oldTable = await dbGet<any>(
        db,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
        ['trade_reviews']
      );
      const newTable = await dbGet<any>(
        db,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
        ['business_reviews']
      );

      if (oldTable && !newTable) {
        await dbExec(db, 'ALTER TABLE trade_reviews RENAME TO business_reviews');
      } else if (!newTable) {
        await dbExec(db, `
          CREATE TABLE IF NOT EXISTS business_reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            track TEXT NOT NULL,
            project_name TEXT,
            review_date TEXT,
            result_type TEXT,
            summary_conclusion TEXT,
            background TEXT,
            judgment_at_that_time TEXT,
            action_at_that_time TEXT,
            later_outcome TEXT,
            root_cause_type TEXT,
            exposed_problem TEXT,
            extracted_lesson TEXT,
            short_lesson TEXT,
            note TEXT,
            is_deleted INTEGER DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
        `);
      }
    }
  },
{
    id: '20260530_006_normalize_task_center_work_days',
    name: 'Normalize task center work day schedule',
    sql: `
      UPDATE task_center_tasks
      SET schedule_days = 'work_days',
          updated_at = CURRENT_TIMESTAMP
      WHERE schedule_days = 'trade_days';
    `
  },
  {
    id: '20260530_007_normalize_annual_plan_change_columns',
    name: 'Normalize annual plan change columns',
    run: async (db: any) => {
      const table = await dbGet<any>(
        db,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
        ['annual_plan_item_changes']
      );
      if (!table) return;

      await ensureMigrationColumn(db, 'annual_plan_item_changes', 'old_role', 'TEXT');
      await ensureMigrationColumn(db, 'annual_plan_item_changes', 'new_role', 'TEXT');
      await ensureMigrationColumn(db, 'annual_plan_item_changes', 'old_action', 'TEXT');
      await ensureMigrationColumn(db, 'annual_plan_item_changes', 'new_action', 'TEXT');
      await ensureMigrationColumn(db, 'annual_plan_item_changes', 'reason', 'TEXT');
      await ensureMigrationColumn(db, 'annual_plan_item_changes', 'next_action', 'TEXT');

      const columns = await dbAll<any>(db, 'PRAGMA table_info(annual_plan_item_changes)');
      const columnNames = new Set(columns.map((column: any) => String(column.name)));
      const copyPairs: Array<[string, string]> = [
        ['old_role_type', 'old_role'],
        ['new_role_type', 'new_role'],
        ['old_action_type', 'old_action'],
        ['new_action_type', 'new_action'],
        ['change_reason', 'reason']
      ];

      for (const [fromColumn, toColumn] of copyPairs) {
        if (!columnNames.has(fromColumn) || !columnNames.has(toColumn)) continue;
        await dbExec(db, `
          UPDATE annual_plan_item_changes
          SET ${toColumn} = COALESCE(NULLIF(${toColumn}, ''), ${fromColumn})
          WHERE ${toColumn} IS NULL OR ${toColumn} = '';
        `);
      }
    }
  },
  {
    id: '20260530_008_enforce_single_active_annual_plan',
    name: 'Enforce single active annual plan per year',
    sql: `
      UPDATE annual_plans
      SET status = '已归档',
          updated_at = CURRENT_TIMESTAMP
      WHERE is_deleted = 0
        AND status = '生效中'
        AND id NOT IN (
          SELECT keep_id FROM (
            SELECT year, MAX(id) AS keep_id
            FROM annual_plans
            WHERE is_deleted = 0 AND status = '生效中'
            GROUP BY year
          )
        );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_annual_plans_active_year
      ON annual_plans(year)
      WHERE is_deleted = 0 AND status = '生效中';
    `
  },
  {
    id: '20260530_009_clean_business_task_center_runtime_config',
    name: 'Clean business task center runtime config',
    run: async (db: any) => {
      const table = await dbGet<any>(
        db,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
        ['task_center_tasks']
      );
      if (!table) return;

      const obsoleteTaskKeys = [
        'metals_daily_update',
        'lottery_daily_update'
      ];
      const placeholders = obsoleteTaskKeys.map(() => '?').join(', ');
      const runsTable = await dbGet<any>(
        db,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
        ['task_center_runs']
      );
      if (runsTable) {
        await dbRun(
          db,
          `DELETE FROM task_center_runs
           WHERE task_key IN (${placeholders})
              OR task_id IN (
                SELECT id FROM task_center_tasks WHERE task_key IN (${placeholders})
              )`,
          [...obsoleteTaskKeys, ...obsoleteTaskKeys]
        );
      }
      await dbRun(
        db,
        `DELETE FROM task_center_tasks WHERE task_key IN (${placeholders})`,
        obsoleteTaskKeys
      );

      const rows = await dbAll<any>(
        db,
        `SELECT id, config_json
         FROM task_center_tasks
         WHERE config_json LIKE '%"db"%'
            OR config_json LIKE '%db_path%'
            OR config_json LIKE '%database_path%'
            OR config_json LIKE '%/Volumes%'
            OR config_json LIKE '%7100%'`
      );
      const runtimePathKeys = ['db', 'db_path', 'database_path'];
      for (const row of rows) {
        let config: Record<string, any>;
        try {
          config = JSON.parse(String(row.config_json || '{}'));
        } catch {
          continue;
        }
        let changed = false;
        for (const key of runtimePathKeys) {
          if (Object.prototype.hasOwnProperty.call(config, key)) {
            delete config[key];
            changed = true;
          }
        }
        if (!changed) continue;
        await dbRun(
          db,
          `UPDATE task_center_tasks
           SET config_json = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [JSON.stringify(config), row.id]
        );
      }
    }
  },
  {
    id: '20260530_010_restore_commodity_metals_price_task',
    name: 'Restore commodity metals price update task',
    sql: `
      INSERT OR IGNORE INTO task_center_tasks
        (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
      VALUES
        (
          'commodity_metals_price_update',
          '商品贵金属价格更新',
          'price',
          'business',
          'commodity_metals_price_update',
          1,
          '17:35',
          'every_day',
          32,
          '{"targets":["黄金9999","白银"]}',
          'pending',
          '每天抓取德璜小程序黄金/白银价格，并写入商品价格工作台；黄金按整数，白银保留一位小数'
        );

      UPDATE task_center_tasks
      SET name = '商品贵金属价格更新',
          task_type = 'commodity_metals_price_update',
          domain = 'price',
          workspace = 'business',
          enabled = 1,
          schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN '17:35' ELSE schedule_time END,
          schedule_days = 'every_day',
          priority = 32,
          config_json = CASE
            WHEN config_json IS NULL OR config_json = '{}' OR config_json = '' THEN '{"targets":["黄金9999","白银"]}'
            ELSE config_json
          END,
          last_message = '每天抓取德璜小程序黄金/白银价格，并写入商品价格工作台；黄金按整数，白银保留一位小数',
          updated_at = CURRENT_TIMESTAMP
      WHERE task_key = 'commodity_metals_price_update';
    `
  },
  {
    id: '20260530_011_create_source_mappings',
    name: 'Create source mappings',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS source_mappings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          source_key TEXT NOT NULL,
          source_name TEXT NOT NULL,
          external_key TEXT NOT NULL,
          external_name TEXT,
          external_meta_json TEXT,
          category_id INTEGER,
          object_id INTEGER,
          variant_id INTEGER NOT NULL DEFAULT 0,
          category_name TEXT,
          object_name TEXT,
          variant_name TEXT,
          status TEXT NOT NULL DEFAULT 'enabled',
          last_seen_at TEXT,
          last_matched_at TEXT,
          last_error TEXT,
          note TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(source_key, external_key)
        );

        CREATE INDEX IF NOT EXISTS idx_source_mappings_source_status
          ON source_mappings(source_key, status);

        CREATE INDEX IF NOT EXISTS idx_source_mappings_target
          ON source_mappings(category_id, object_id, variant_id);
      `);

      const rows = [
        {
          source_key: 'dehuang_metals',
          source_name: '德璜小程序贵金属',
          external_key: '黄金9999',
          external_name: '黄金9999',
          category_name: '贵金属',
          object_name: '黄金',
          variant_name: '',
          external_meta_json: { digits: 0 }
        },
        {
          source_key: 'dehuang_metals',
          source_name: '德璜小程序贵金属',
          external_key: '白银',
          external_name: '白银',
          category_name: '贵金属',
          object_name: '白银',
          variant_name: '',
          external_meta_json: { digits: 1 }
        },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '929006833488630705', external_name: 'XG限定', category_name: '泡泡玛特', object_name: 'XG限定', variant_name: '', external_meta_json: { query: 'XG限定', spu_id: '929006833488630705' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '789523968431240995', external_name: 'Magic of Pumpkin', category_name: '泡泡玛特', object_name: '万圣节', variant_name: '', external_meta_json: { query: 'Magic of Pumpkin', spu_id: '789523968431240995' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '875239228831738922', external_name: '向往之处', category_name: '泡泡玛特', object_name: '嘎子姐', variant_name: '', external_meta_json: { query: '向往之处', spu_id: '875239228831738922' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '704852597684613737', external_name: 'MOKOKO 春花', category_name: '泡泡玛特', object_name: '大春花', variant_name: '', external_meta_json: { query: 'MOKOKO 春花', spu_id: '704852597684613737' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '675597453717760702', external_name: '大甜心', category_name: '泡泡玛特', object_name: '大甜心', variant_name: '', external_meta_json: { query: '大甜心', spu_id: '675597453717760702' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '778075948925892646', external_name: '大米兰', category_name: '泡泡玛特', object_name: '大米兰', variant_name: '', external_meta_json: { query: '大米兰', spu_id: '778075948925892646' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '927988138113005044', external_name: '姜饼人1/8', category_name: '泡泡玛特', object_name: '姜饼人', variant_name: '', external_meta_json: { query: '姜饼人1/8', spu_id: '927988138113005044' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '672953785382971923', external_name: '小甜心', category_name: '泡泡玛特', object_name: '小甜心', variant_name: '', external_meta_json: { query: '小甜心', spu_id: '672953785382971923' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '681855448701274650', external_name: 'Catch Me If You Like Me', category_name: '泡泡玛特', object_name: '情人节', variant_name: '', external_meta_json: { query: 'Catch Me If You Like Me', spu_id: '681855448701274650' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '650794262396462371', external_name: '拿铁', category_name: '泡泡玛特', object_name: '拿铁', variant_name: '', external_meta_json: { query: '拿铁', spu_id: '650794262396462371' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '954718264364114252', external_name: '星星人礼盒', category_name: '泡泡玛特', object_name: '星星人礼盒', variant_name: '', external_meta_json: { query: '星星人礼盒', spu_id: '954718264364114252' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '897177903526088129', external_name: '晒晒', category_name: '泡泡玛特', object_name: '晒晒', variant_name: '', external_meta_json: { query: '晒晒', spu_id: '897177903526088129' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '915985249635145047', external_name: '毛球', category_name: '泡泡玛特', object_name: '毛球', variant_name: '', external_meta_json: { query: '毛球', spu_id: '915985249635145047' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '704906800172085180', external_name: 'FALL INTO SPRING', category_name: '泡泡玛特', object_name: '白裙子', variant_name: '', external_meta_json: { query: 'FALL INTO SPRING', spu_id: '704906800172085180' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '740254741795247881', external_name: 'The Blue Diamond', category_name: '泡泡玛特', object_name: '蓝裙子', variant_name: '', external_meta_json: { query: 'The Blue Diamond', spu_id: '740254741795247881' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '970617028555622512', external_name: '醒醒', category_name: '泡泡玛特', object_name: '醒醒', variant_name: '', external_meta_json: { query: '醒醒', spu_id: '970617028555622512' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '801090280999627960', external_name: '闪闪', category_name: '泡泡玛特', object_name: '闪闪', variant_name: '', external_meta_json: { query: '闪闪', spu_id: '801090280999627960' } },
        { source_key: 'qiandao_popmart', source_name: '千岛泡泡玛特', external_key: '593651152747287737', external_name: 'JUMP FOR JOY', category_name: '泡泡玛特', object_name: '飞行员', variant_name: '', external_meta_json: { query: 'JUMP FOR JOY', spu_id: '593651152747287737' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|日版OLED|红蓝', external_name: 'Switch OLED日版红蓝', category_name: '游戏机', object_name: 'Switch OLED日版红蓝', variant_name: '', external_meta_json: { brand: '任天堂', name: '日版OLED', key: '红蓝' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|日版OLED|白色', external_name: 'Switch OLED日版黑白', category_name: '游戏机', object_name: 'Switch OLED日版黑白', variant_name: '', external_meta_json: { brand: '任天堂', name: '日版OLED', key: '白色' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|日版续航|灰色', external_name: 'Switch日版续航灰', category_name: '游戏机', object_name: 'Switch日版续航灰', variant_name: '', external_meta_json: { brand: '任天堂', name: '日版续航', key: '灰色' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|日版续航|红蓝', external_name: 'Switch日版续航红蓝', category_name: '游戏机', object_name: 'Switch日版续航红蓝', variant_name: '', external_meta_json: { brand: '任天堂', name: '日版续航', key: '红蓝' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|港版OLED|红蓝', external_name: 'Switch OLED港版红蓝', category_name: '游戏机', object_name: 'Switch OLED港版红蓝', variant_name: '', external_meta_json: { brand: '任天堂', name: '港版OLED', key: '红蓝' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|港版OLED|白色', external_name: 'Switch OLED港版黑白', category_name: '游戏机', object_name: 'Switch OLED港版黑白', variant_name: '', external_meta_json: { brand: '任天堂', name: '港版OLED', key: '白色' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|Switch2港版LCD|单机标准版', external_name: 'NS2港版单机原盒', category_name: '游戏机', object_name: 'NS2港版单机原盒', variant_name: '', external_meta_json: { brand: '任天堂', name: 'Switch2港版LCD', key: '单机标准版' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|Switch2港版LCD|马里奥赛车世界套装', external_name: 'NS2港版捆绑马车同捆', category_name: '游戏机', object_name: 'NS2港版捆绑马车同捆', variant_name: '', external_meta_json: { brand: '任天堂', name: 'Switch2港版LCD', key: '马里奥赛车世界套装' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|Switch2新加坡版|单机', external_name: 'NS2新加坡单机原盒', category_name: '游戏机', object_name: 'NS2新加坡单机原盒', variant_name: '', external_meta_json: { brand: '任天堂', name: 'Switch2新加坡版', key: '单机' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '任天堂|Switch2新加坡版|马里奥套装', external_name: 'NS2新加坡同捆', category_name: '游戏机', object_name: 'NS2新加坡同捆', variant_name: '', external_meta_json: { brand: '任天堂', name: 'Switch2新加坡版', key: '马里奥套装' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5国行|光驱Slim', external_name: 'PS5国行光驱slim', category_name: '游戏机', object_name: 'PS5国行光驱slim', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5国行', key: '光驱Slim' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5国行|数字Slim', external_name: 'PS5国行数字slim', category_name: '游戏机', object_name: 'PS5国行数字slim', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5国行', key: '数字Slim' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5国行|PRO数字', external_name: 'PS5 Pro国行数字', category_name: '游戏机', object_name: 'PS5 Pro国行数字', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5国行', key: 'PRO数字' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5日版|光驱Slim', external_name: 'PS5日版光驱slim', category_name: '游戏机', object_name: 'PS5日版光驱slim', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5日版', key: '光驱Slim' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5日版|数字Slim', external_name: 'PS5日版数字slim', category_name: '游戏机', object_name: 'PS5日版数字slim', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5日版', key: '数字Slim' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5日版|PRO数字', external_name: 'PS5 Pro日版数字', category_name: '游戏机', object_name: 'PS5 Pro日版数字', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5日版', key: 'PRO数字' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5港版|光驱Slim', external_name: 'PS5港版光驱slim', category_name: '游戏机', object_name: 'PS5港版光驱slim', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5港版', key: '光驱Slim' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5港版|数字Slim', external_name: 'PS5港版数字', category_name: '游戏机', object_name: 'PS5港版数字', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5港版', key: '数字Slim' } },
        { source_key: 'dongxu_game_console', source_name: '东旭游戏机档口', external_key: '索尼|PS5港版|PRO数字', external_name: 'PS5 Pro港版数字', category_name: '游戏机', object_name: 'PS5 Pro港版数字', variant_name: '', external_meta_json: { brand: '索尼', name: 'PS5港版', key: 'PRO数字' } }
      ];

      for (const row of rows) {
        const category = await dbGet<any>(
          db,
          "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
          [row.category_name]
        );
        const object = category
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [category.id, row.object_name]
          )
          : null;
        const variant = object && row.variant_name
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [object.id, row.variant_name]
          )
          : null;
        const status = category && object && (!row.variant_name || variant) ? 'enabled' : 'unmapped';
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            row.source_key,
            row.source_name,
            row.external_key,
            row.external_name,
            JSON.stringify(row.external_meta_json || {}),
            category?.id || null,
            object?.id || null,
            variant?.id || 0,
            category?.name || row.category_name,
            object?.name || row.object_name,
            variant?.name || row.variant_name || '',
            status,
            status === 'enabled' ? '' : '初始化时未找到对应主数据，请在数据源映射页面确认'
          ]
        );
      }
    }
  },
  {
    id: '20260530_012_add_annual_plan_soft_links',
    name: 'Add annual plan soft links',
    run: async (db: any) => {
      const addAnnualPlanLink = async (tableName: string, indexName: string) => {
        if (!(await migrationTableExists(db, tableName))) return;
        await ensureMigrationColumn(db, tableName, 'annual_plan_item_id', 'INTEGER');
        await dbExec(
          db,
          `CREATE INDEX IF NOT EXISTS ${quoteMigrationIdentifier(indexName)}
           ON ${quoteMigrationIdentifier(tableName)}(annual_plan_item_id);`
        );
      };

      await addAnnualPlanLink('buying_plans', 'idx_buying_plans_annual_plan_item');
      await addAnnualPlanLink('selling_plans', 'idx_selling_plans_annual_plan_item');
      await addAnnualPlanLink('watchlist_items', 'idx_watchlist_items_annual_plan_item');
      await addAnnualPlanLink('business_reviews', 'idx_business_reviews_annual_plan_item');
    }
  },
  {
    id: '20260531_001_create_category_profiles',
    name: 'Create category profiles',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS category_profiles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category_id INTEGER,
          category_name TEXT NOT NULL,
          object_name TEXT,
          variant_name TEXT,
          business_style TEXT,
          operation_scene TEXT,
          supply_mode TEXT,
          sales_mode TEXT,
          price_pattern TEXT,
          risk_points TEXT,
          operating_discipline TEXT,
          data_caliber TEXT,
          experience_notes TEXT,
          decision_notes TEXT,
          extra_json TEXT DEFAULT '{}',
          status TEXT NOT NULL DEFAULT 'active',
          note TEXT,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
        );

        CREATE INDEX IF NOT EXISTS idx_category_profiles_category
          ON category_profiles(category_id, category_name, status, is_deleted);

        CREATE INDEX IF NOT EXISTS idx_category_profiles_object
          ON category_profiles(category_name, object_name, variant_name, status, is_deleted);
      `);
    }
  },
  {
    id: '20260531_002_create_price_quality_alert_reviews',
    name: 'Create price quality alert review states',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS price_quality_alert_reviews (
          alert_key TEXT PRIMARY KEY,
          status TEXT NOT NULL DEFAULT 'pending',
          note TEXT,
          reviewed_at TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_price_records_series_date
          ON price_records(category, object_name, variant, date, id);

        CREATE INDEX IF NOT EXISTS idx_price_quality_alert_reviews_status
          ON price_quality_alert_reviews(status, updated_at DESC);
      `);
    }
  },
  {
    id: '20260531_003_seed_longchao_source_mapping',
    name: 'Seed Longchao source mapping',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      const category = await dbGet<any>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['纪念钞']
      );
      const object = category
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [category.id, '龙钞']
        )
        : null;
      const variant = object
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [object.id, '散张']
        )
        : null;
      const status = category && object && variant ? 'enabled' : 'unmapped';

      await dbRun(
        db,
        `INSERT OR IGNORE INTO source_mappings
           (source_key, source_name, external_key, external_name, external_meta_json,
            category_id, object_id, variant_id, category_name, object_name, variant_name,
            status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'airmb_longchao_presale',
          '爱藏龙钞散张',
          '1|3|散张',
          '龙钞散张',
          JSON.stringify({ goods_id: '1', cat_id: '3', page_size: 100 }),
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '纪念钞',
          object?.name || '龙钞',
          variant?.name || '散张',
          status,
          status === 'enabled' ? '' : '初始化时未找到纪念钞/龙钞/散张主数据，请在数据源映射页面确认'
        ]
      );
    }
  },
  {
    id: '20260531_004_split_longchao_standard_10_variants',
    name: 'Split Longchao standard 10 variants',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const category = await dbGet<any>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['纪念钞']
      );
      const object = category
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [category.id, '龙钞']
        )
        : null;

      const sourceMappingsExists = await migrationTableExists(db, 'source_mappings');
      const renameVariant = async (fromName: string, toName: string) => {
        if (!object) return null;
        const from = await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ?",
          [object.id, fromName]
        );
        let to = await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ?",
          [object.id, toName]
        );

        if (from && !to) {
          await dbRun(
            db,
            "UPDATE variants SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [toName, from.id]
          );
          to = { ...from, name: toName };
        } else if (from && to && from.id !== to.id) {
          if (sourceMappingsExists) {
            await dbRun(
              db,
              `UPDATE source_mappings
               SET variant_id = ?,
                   variant_name = ?,
                   updated_at = CURRENT_TIMESTAMP
               WHERE variant_id = ?`,
              [to.id, toName, from.id]
            );
          }
          await dbRun(
            db,
            `UPDATE variants
             SET is_archived = 1,
                 archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                 updated_at = CURRENT_TIMESTAMP,
                 note = TRIM(COALESCE(note, '') || CASE WHEN COALESCE(note, '') = '' THEN '' ELSE '\n' END || ?)
             WHERE id = ?`,
            [`已合并到${toName}`, from.id]
          );
        }

        return to;
      };

      const standardWith4 = await renameVariant('标十', '标10带4');
      await renameVariant('标十无4', '标10不带4');

      if (await migrationTableExists(db, 'price_records')) {
        await dbRun(
          db,
          `UPDATE price_records
           SET variant = '标10带4',
               updated_at = CURRENT_TIMESTAMP
           WHERE category = '纪念钞'
             AND object_name = '龙钞'
             AND variant = '标十'`
        );
        await dbRun(
          db,
          `UPDATE price_records
           SET variant = '标10不带4',
               updated_at = CURRENT_TIMESTAMP
           WHERE category = '纪念钞'
             AND object_name = '龙钞'
             AND variant = '标十无4'`
        );
      }

      if (sourceMappingsExists) {
        const newMapping = await dbGet<any>(
          db,
          "SELECT id FROM source_mappings WHERE source_key = ? AND external_key = ?",
          ['airmb_longchao_presale', '1|13|标10带4']
        );
        const oldMapping = await dbGet<any>(
          db,
          `SELECT id
           FROM source_mappings
           WHERE source_key = ?
             AND external_key IN ('1|13|标十', '1|13|标10', '1|13|标十带4')
           ORDER BY id
           LIMIT 1`,
          ['airmb_longchao_presale']
        );

        await dbRun(
          db,
          "UPDATE source_mappings SET source_name = ?, updated_at = CURRENT_TIMESTAMP WHERE source_key = ?",
          ['爱藏龙钞', 'airmb_longchao_presale']
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET variant_name = '标10带4',
               external_name = CASE
                 WHEN external_name IN ('龙钞标十', '龙钞标10') THEN '龙钞标10带4'
                 ELSE REPLACE(external_name, '标十', '标10带4')
               END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = 'airmb_longchao_presale'
             AND variant_name IN ('标十', '标10')`
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET variant_name = '标10不带4',
               external_name = REPLACE(REPLACE(external_name, '标十无4', '标10不带4'), '标10无4', '标10不带4'),
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = 'airmb_longchao_presale'
             AND variant_name IN ('标十无4', '标10无4')`
        );

        if (oldMapping && !newMapping) {
          await dbRun(
            db,
            `UPDATE source_mappings
             SET external_key = '1|13|标10带4',
                 external_name = '龙钞标10带4',
                 external_meta_json = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [JSON.stringify({ goods_id: '1', cat_id: '13', page_size: 100 }), oldMapping.id]
          );
        } else if (oldMapping && newMapping) {
          await dbRun(
            db,
            `UPDATE source_mappings
             SET status = 'disabled',
                 note = '已拆分为 1|13|标10带4，保留旧映射用于追溯',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [oldMapping.id]
          );
        }

        const mappingStatus = category && object && standardWith4 ? 'enabled' : 'unmapped';
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'airmb_longchao_presale',
            '爱藏龙钞',
            '1|13|标10带4',
            '龙钞标10带4',
            JSON.stringify({ goods_id: '1', cat_id: '13', page_size: 100 }),
            category?.id || null,
            object?.id || null,
            standardWith4?.id || 0,
            category?.name || '纪念钞',
            object?.name || '龙钞',
            standardWith4?.name || '标10带4',
            mappingStatus,
            mappingStatus === 'enabled' ? '' : '初始化时未找到纪念钞/龙钞/标10带4主数据，请在数据源映射页面确认'
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = ?,
               note = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ?
             AND external_key = ?`,
          [
            '爱藏龙钞',
            '龙钞标10带4',
            JSON.stringify({ goods_id: '1', cat_id: '13', page_size: 100 }),
            category?.id || null,
            object?.id || null,
            standardWith4?.id || 0,
            category?.name || '纪念钞',
            object?.name || '龙钞',
            standardWith4?.name || '标10带4',
            mappingStatus,
            mappingStatus === 'enabled' ? '' : '初始化时未找到纪念钞/龙钞/标10带4主数据，请在数据源映射页面确认',
            'airmb_longchao_presale',
            '1|13|标10带4'
          ]
        );
      }

      if (await migrationTableExists(db, 'category_profiles')) {
        await dbRun(
          db,
          `UPDATE category_profiles
           SET business_style = REPLACE(REPLACE(business_style, '标十无4', '标10不带4'), '标十', '标10带4'),
               operation_scene = REPLACE(REPLACE(operation_scene, '标十无4', '标10不带4'), '标十', '标10带4'),
               supply_mode = REPLACE(REPLACE(supply_mode, '标十无4', '标10不带4'), '标十', '标10带4'),
               sales_mode = REPLACE(REPLACE(sales_mode, '标十无4', '标10不带4'), '标十', '标10带4'),
               price_pattern = REPLACE(REPLACE(price_pattern, '标十无4', '标10不带4'), '标十', '标10带4'),
               risk_points = REPLACE(REPLACE(risk_points, '标十无4', '标10不带4'), '标十', '标10带4'),
               operating_discipline = REPLACE(REPLACE(operating_discipline, '标十无4', '标10不带4'), '标十', '标10带4'),
               data_caliber = REPLACE(REPLACE(data_caliber, '标十无4', '标10不带4'), '标十', '标10带4'),
               experience_notes = REPLACE(REPLACE(experience_notes, '标十无4', '标10不带4'), '标十', '标10带4'),
               decision_notes = REPLACE(REPLACE(decision_notes, '标十无4', '标10不带4'), '标十', '标10带4'),
               extra_json = REPLACE(REPLACE(extra_json, '标十无4', '标10不带4'), '标十', '标10带4'),
               note = REPLACE(REPLACE(note, '标十无4', '标10不带4'), '标十', '标10带4'),
               updated_at = CURRENT_TIMESTAMP
           WHERE category_name = '纪念钞'`
        );
      }
    }
  },
  {
    id: '20260531_005_seed_longchao_standard_10_no4_source_mapping',
    name: 'Seed Longchao standard 10 no-4 source mapping',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      const category = await dbGet<any>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['纪念钞']
      );
      const object = category
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [category.id, '龙钞']
        )
        : null;
      const variant = object
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [object.id, '标10不带4']
        )
        : null;
      const status = category && object && variant ? 'enabled' : 'unmapped';
      const metaJson = JSON.stringify({ goods_id: '1', cat_id: '63', page_size: 100 });

      const targetMapping = await dbGet<any>(
        db,
        "SELECT id FROM source_mappings WHERE source_key = ? AND external_key = ?",
        ['airmb_longchao_presale', '1|63|标10不带4']
      );
      const oldMapping = await dbGet<any>(
        db,
        `SELECT id
         FROM source_mappings
         WHERE source_key = ?
           AND external_key IN ('1|63|标10无四', '1|63|标10无4', '1|63|标十无4', '1|63|标十无四')
         ORDER BY id
         LIMIT 1`,
        ['airmb_longchao_presale']
      );

      await dbRun(
        db,
        "UPDATE source_mappings SET source_name = ?, updated_at = CURRENT_TIMESTAMP WHERE source_key = ?",
        ['爱藏龙钞', 'airmb_longchao_presale']
      );

      if (oldMapping && !targetMapping) {
        await dbRun(
          db,
          `UPDATE source_mappings
           SET external_key = '1|63|标10不带4',
               external_name = '龙钞标10无四',
               external_meta_json = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [metaJson, oldMapping.id]
        );
      } else if (oldMapping && targetMapping) {
        await dbRun(
          db,
          `UPDATE source_mappings
           SET status = 'disabled',
               note = '已拆分为 1|63|标10不带4，保留旧映射用于追溯',
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [oldMapping.id]
        );
      }

      await dbRun(
        db,
        `INSERT OR IGNORE INTO source_mappings
           (source_key, source_name, external_key, external_name, external_meta_json,
            category_id, object_id, variant_id, category_name, object_name, variant_name,
            status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'airmb_longchao_presale',
          '爱藏龙钞',
          '1|63|标10不带4',
          '龙钞标10无四',
          metaJson,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '纪念钞',
          object?.name || '龙钞',
          variant?.name || '标10不带4',
          status,
          status === 'enabled' ? '源头口径为标10无四；系统主数据统一为标10不带4' : '初始化时未找到纪念钞/龙钞/标10不带4主数据，请在数据源映射页面确认'
        ]
      );
      await dbRun(
        db,
        `UPDATE source_mappings
         SET source_name = ?,
             external_name = ?,
             external_meta_json = ?,
             category_id = ?,
             object_id = ?,
             variant_id = ?,
             category_name = ?,
             object_name = ?,
             variant_name = ?,
             status = ?,
             note = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE source_key = ?
           AND external_key = ?`,
        [
          '爱藏龙钞',
          '龙钞标10无四',
          metaJson,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '纪念钞',
          object?.name || '龙钞',
          variant?.name || '标10不带4',
          status,
          status === 'enabled' ? '源头口径为标10无四；系统主数据统一为标10不带4' : '初始化时未找到纪念钞/龙钞/标10不带4主数据，请在数据源映射页面确认',
          'airmb_longchao_presale',
          '1|63|标10不带4'
        ]
      );
    }
  },
  {
    id: '20260531_006_remove_invalid_longchao_standard_10_sample_prices',
    name: 'Remove invalid Longchao standard 10 sample prices',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'price_records'))) return;

      await dbRun(
        db,
        `DELETE FROM price_records
         WHERE category = '纪念钞'
           AND object_name = '龙钞'
           AND variant IN ('标10带4', '标10不带4')
           AND source = '爱藏参考'
           AND price < 100`
      );
    }
  },
  {
    id: '20260531_007_seed_longyinbi_xintai_source_mapping',
    name: 'Seed Longyinbi Xintai source mapping',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;
      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      let category = await dbGet<any>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['纪念币']
      );
      if (!category) {
        await dbRun(
          db,
          "INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          ['纪念币']
        );
        category = await dbGet<any>(
          db,
          "SELECT id, name FROM categories WHERE name = ?",
          ['纪念币']
        );
      }

      let object = category
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [category.id, '龙银币']
        )
        : null;
      if (category && !object) {
        await dbRun(
          db,
          "INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          [category.id, '龙银币']
        );
        object = await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ?",
          [category.id, '龙银币']
        );
      }

      let variant = object
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [object.id, '2025年信泰评级']
        )
        : null;
      if (object && !variant) {
        await dbRun(
          db,
          "INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at, note) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?)",
          [object.id, '2025年信泰评级', '源头为 2025 龙银币裸币，入库按信泰评级参考价=裸币+100']
        );
        variant = await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ?",
          [object.id, '2025年信泰评级']
        );
      }

      if (await migrationTableExists(db, 'price_records')) {
        await dbRun(
          db,
          `UPDATE price_records
           SET object_name = '龙银币',
               variant = '2025年信泰评级',
               note = TRIM(COALESCE(note, '') || CASE WHEN COALESCE(note, '') = '' THEN '' ELSE '\n' END || '历史口径从龙银币裸币/2025年迁移为龙银币/2025年信泰评级'),
               updated_at = CURRENT_TIMESTAMP
           WHERE category = '纪念币'
             AND object_name = '龙银币裸币'
             AND variant = '2025年'`
        );
      }

      const oldObject = category
        ? await dbGet<any>(
          db,
          "SELECT id FROM objects WHERE category_id = ? AND name = ?",
          [category.id, '龙银币裸币']
        )
        : null;
      if (oldObject) {
        await dbRun(
          db,
          `UPDATE variants
           SET is_archived = 1,
               archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
               note = TRIM(COALESCE(note, '') || CASE WHEN COALESCE(note, '') = '' THEN '' ELSE '\n' END || '已改用 龙银币 / 2025年信泰评级；裸币源头只作为加价参考'),
               updated_at = CURRENT_TIMESTAMP
           WHERE object_id = ?
             AND name = '2025年'`,
          [oldObject.id]
        );
      }

      const status = category && object && variant ? 'enabled' : 'unmapped';
      const externalKey = '7|1369|2025龙银币裸币|信泰+100';
      const metaJson = JSON.stringify({
        goods_id: '7',
        cat_id: '1369',
        page_size: 100,
        price_offset: 100,
        price_offset_reason: '信泰评级参考价=裸币源头价+100'
      });

      await dbRun(
        db,
        `INSERT OR IGNORE INTO source_mappings
           (source_key, source_name, external_key, external_name, external_meta_json,
            category_id, object_id, variant_id, category_name, object_name, variant_name,
            status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'airmb_longyinbi_presale',
          '爱藏龙银币',
          externalKey,
          '2025龙银币裸币',
          metaJson,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '纪念币',
          object?.name || '龙银币',
          variant?.name || '2025年信泰评级',
          status,
          status === 'enabled' ? '源头为裸币；入库为信泰评级参考价，价格=裸币+100' : '初始化时未找到纪念币/龙银币/2025年信泰评级主数据，请在数据源映射页面确认'
        ]
      );
      await dbRun(
        db,
        `UPDATE source_mappings
         SET source_name = ?,
             external_name = ?,
             external_meta_json = ?,
             category_id = ?,
             object_id = ?,
             variant_id = ?,
             category_name = ?,
             object_name = ?,
             variant_name = ?,
             status = ?,
             note = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE source_key = ?
           AND external_key = ?`,
        [
          '爱藏龙银币',
          '2025龙银币裸币',
          metaJson,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '纪念币',
          object?.name || '龙银币',
          variant?.name || '2025年信泰评级',
          status,
          status === 'enabled' ? '源头为裸币；入库为信泰评级参考价，价格=裸币+100' : '初始化时未找到纪念币/龙银币/2025年信泰评级主数据，请在数据源映射页面确认',
          'airmb_longyinbi_presale',
          externalKey
        ]
      );
    }
  },
  {
    id: '20260531_008_seed_longyinbi_price_task',
    name: 'Seed Longyinbi price update task',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;

      await dbRun(
        db,
        `INSERT OR IGNORE INTO task_center_tasks
           (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'longyinbi_price_update',
          '龙银币价格更新',
          'price',
          'business',
          'longyinbi_price_update',
          1,
          '18:05',
          'every_day',
          33,
          JSON.stringify({ price_offset: 100 }),
          'pending',
          '每天抓取爱藏 2025 龙银币裸币价，并按信泰评级参考价=裸币+100 写入商品价格工作台'
        ]
      );
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET name = ?,
             task_type = ?,
             domain = ?,
             workspace = ?,
             enabled = 1,
             schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN ? ELSE schedule_time END,
             schedule_days = ?,
             priority = ?,
             config_json = CASE
               WHEN config_json IS NULL OR config_json = '{}' OR config_json = '' THEN ?
               ELSE config_json
             END,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '龙银币价格更新',
          'longyinbi_price_update',
          'price',
          'business',
          '18:05',
          'every_day',
          33,
          JSON.stringify({ price_offset: 100 }),
          '每天抓取爱藏 2025 龙银币裸币价，并按信泰评级参考价=裸币+100 写入商品价格工作台',
          'longyinbi_price_update'
        ]
      );
    }
  },
  {
    id: '20260703_001_seed_longyinbi_2026_xintai_source_mapping',
    name: 'Seed Longyinbi 2026 Xintai source mapping',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;
      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      let category = await dbGet<any>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['纪念币']
      );
      if (!category) {
        await dbRun(
          db,
          "INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          ['纪念币']
        );
        category = await dbGet<any>(
          db,
          "SELECT id, name FROM categories WHERE name = ?",
          ['纪念币']
        );
      }

      let object = category
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [category.id, '龙银币']
        )
        : null;
      if (category && !object) {
        await dbRun(
          db,
          "INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          [category.id, '龙银币']
        );
        object = await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ?",
          [category.id, '龙银币']
        );
      }

      let variant = object
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [object.id, '2026年信泰评级']
        )
        : null;
      if (object && !variant) {
        await dbRun(
          db,
          "INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at, note) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?)",
          [object.id, '2026年信泰评级', '源头为龙银币裸币，入库按 2026 信泰评级参考价=裸币-70']
        );
        variant = await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ?",
          [object.id, '2026年信泰评级']
        );
      }

      const status = category && object && variant ? 'enabled' : 'unmapped';
      const externalKey = '7|1369|2025龙银币裸币|2026信泰-70';
      const metaJson = JSON.stringify({
        goods_id: '7',
        cat_id: '1369',
        page_size: 100,
        price_offset: -70,
        price_offset_reason: '2026 信泰评级参考价=裸币源头价-70',
        start_date: '2026-07-05',
        start_date_reason: '2026 信泰评级旧历史来源不准，从 2026-07-05 起自动采集；旧历史由用户手工补'
      });
      const mappingNote = status === 'enabled'
        ? '源头为裸币；入库为 2026 年信泰评级参考价，价格=裸币-70'
        : '初始化时未找到纪念币/龙银币/2026年信泰评级主数据，请在数据源映射页面确认';

      await dbRun(
        db,
        `INSERT OR IGNORE INTO source_mappings
           (source_key, source_name, external_key, external_name, external_meta_json,
            category_id, object_id, variant_id, category_name, object_name, variant_name,
            status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'airmb_longyinbi_presale',
          '爱藏龙银币',
          externalKey,
          '2025龙银币裸币',
          metaJson,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '纪念币',
          object?.name || '龙银币',
          variant?.name || '2026年信泰评级',
          status,
          mappingNote
        ]
      );
      await dbRun(
        db,
        `UPDATE source_mappings
         SET source_name = ?,
             external_name = ?,
             external_meta_json = ?,
             category_id = ?,
             object_id = ?,
             variant_id = ?,
             category_name = ?,
             object_name = ?,
             variant_name = ?,
             status = ?,
             note = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE source_key = ?
           AND external_key = ?`,
        [
          '爱藏龙银币',
          '2025龙银币裸币',
          metaJson,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '纪念币',
          object?.name || '龙银币',
          variant?.name || '2026年信泰评级',
          status,
          mappingNote,
          'airmb_longyinbi_presale',
          externalKey
        ]
      );

      if (await migrationTableExists(db, 'task_center_tasks')) {
        const taskMessage = '每天抓取爱藏 2025 龙银币裸币价，并同步写入 2025年信泰评级=裸币+100、2026年信泰评级=裸币-70';
        await dbRun(
          db,
          `UPDATE task_center_tasks
           SET config_json = ?,
               last_message = CASE
                 WHEN last_status = 'pending' OR last_message LIKE '每天抓取爱藏%' THEN ?
                 ELSE last_message
               END,
               updated_at = CURRENT_TIMESTAMP
           WHERE task_key = ?`,
          [
            JSON.stringify({
              target_offsets: {
                '2025年信泰评级': 100,
                '2026年信泰评级': -70
              },
              target_start_dates: {
                '2026年信泰评级': '2026-07-05'
              }
            }),
            taskMessage,
            'longyinbi_price_update'
          ]
        );
      }
    }
  },
  {
    id: '20260531_009_refresh_longchao_profile_historical_validation',
    name: 'Refresh Longchao profile historical validation',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'category_profiles'))) return;
      if (!(await migrationTableExists(db, 'price_records'))) return;

      const profile = await dbGet<any>(
        db,
        `SELECT id, extra_json
         FROM category_profiles
         WHERE category_name = ?
           AND COALESCE(is_deleted, 0) = 0
         ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
         LIMIT 1`,
        ['纪念钞']
      );
      if (!profile) return;

      const rows = await dbAll<any>(
        db,
        `SELECT
           pr.variant,
           COUNT(*) AS record_count,
           MIN(pr.date) AS first_date,
           MAX(pr.date) AS latest_date,
           MIN(pr.price) AS min_price,
           MAX(pr.price) AS max_price,
           ROUND(AVG(pr.price), 2) AS avg_price,
           (SELECT x.price
            FROM price_records x
            WHERE x.category = '纪念钞'
              AND x.object_name = '龙钞'
              AND x.variant = pr.variant
            ORDER BY x.date ASC, x.id ASC
            LIMIT 1) AS first_price,
           (SELECT x.price
            FROM price_records x
            WHERE x.category = '纪念钞'
              AND x.object_name = '龙钞'
              AND x.variant = pr.variant
            ORDER BY x.date DESC, x.id DESC
            LIMIT 1) AS latest_price,
           (SELECT x.date
            FROM price_records x
            WHERE x.category = '纪念钞'
              AND x.object_name = '龙钞'
              AND x.variant = pr.variant
            ORDER BY x.price DESC, x.date ASC, x.id ASC
            LIMIT 1) AS high_date,
           (SELECT x.date
            FROM price_records x
            WHERE x.category = '纪念钞'
              AND x.object_name = '龙钞'
              AND x.variant = pr.variant
            ORDER BY x.price ASC, x.date ASC, x.id ASC
            LIMIT 1) AS low_date
         FROM price_records pr
         WHERE pr.category = '纪念钞'
           AND pr.object_name = '龙钞'
           AND pr.variant IN ('散张', '标10带4', '标10不带4')
         GROUP BY pr.variant
         ORDER BY CASE pr.variant
           WHEN '散张' THEN 0
           WHEN '标10带4' THEN 1
           WHEN '标10不带4' THEN 2
           ELSE 3
         END`
      );
      if (rows.length === 0) return;

      const toNumber = (value: unknown) => Number(value) || 0;
      const formatPrice = (value: unknown) => {
        const number = toNumber(value);
        return Number.isInteger(number) ? String(number) : number.toFixed(2);
      };
      const drawdownPercent = (row: any) => {
        const maxPrice = toNumber(row.max_price);
        const latestPrice = toNumber(row.latest_price);
        if (!maxPrice) return 0;
        return Math.round(((maxPrice - latestPrice) / maxPrice) * 1000) / 10;
      };
      const gainPercent = (row: any) => {
        const firstPrice = toNumber(row.first_price);
        const maxPrice = toNumber(row.max_price);
        if (!firstPrice) return 0;
        return Math.round(((maxPrice - firstPrice) / firstPrice) * 1000) / 10;
      };

      const totalRecords = rows.reduce((sum: number, row: any) => sum + toNumber(row.record_count), 0);
      const dates = rows.flatMap((row: any) => [row.first_date, row.latest_date]).filter(Boolean).sort();
      const main = rows.find((row: any) => row.variant === '散张') || rows[0];
      const standardWith4 = rows.find((row: any) => row.variant === '标10带4');
      const standardNo4 = rows.find((row: any) => row.variant === '标10不带4');
      const standardSupports = [standardWith4, standardNo4]
        .filter(Boolean)
        .map((row: any) => `${row.variant} 从高点 ${row.high_date} 的 ${formatPrice(row.max_price)} 回到 ${row.latest_date} 的 ${formatPrice(row.latest_price)}，回撤约 ${drawdownPercent(row)}%，说明标10更多用于辅助观察溢价和方向，不适合当主战场。`);

      let extra: Record<string, any> = {};
      try {
        extra = JSON.parse(profile.extra_json || '{}') || {};
      } catch {
        extra = {};
      }

      extra.historical_validation = {
        confidence: toNumber(main.record_count) >= 200 ? 'high' : 'medium',
        confidence_label: toNumber(main.record_count) >= 200 ? '高' : '中',
        coverage: {
          record_count: totalRecords,
          date_range: dates.length ? `${dates[0]} 至 ${dates[dates.length - 1]}` : undefined,
          main_sources: ['爱藏龙钞'],
          variants: rows.map((row: any) => ({
            name: row.variant,
            record_count: toNumber(row.record_count),
            date_range: `${row.first_date} 至 ${row.latest_date}`,
            first_price: toNumber(row.first_price),
            high_price: toNumber(row.max_price),
            high_date: row.high_date,
            low_price: toNumber(row.min_price),
            low_date: row.low_date,
            latest_price: toNumber(row.latest_price),
            drawdown_from_high_percent: drawdownPercent(row),
            high_gain_from_first_percent: gainPercent(row)
          }))
        },
        summary: `本地价格已经能支持龙钞画像的核心判断：散张从 ${main.first_date} 的 ${formatPrice(main.first_price)} 拉到 ${main.high_date} 的 ${formatPrice(main.max_price)}，再回到 ${main.latest_date} 的 ${formatPrice(main.latest_price)}，高点回撤约 ${drawdownPercent(main)}%。它有题材弹性，也会在弱市里长时间阴跌；实战主看散张，标10只做辅助，高溢价靓号不纳入执行。`,
        supports: [
          `散张共有 ${main.record_count} 条记录，覆盖 ${main.first_date} 至 ${main.latest_date}，数据密度足够做画像反证。`,
          `散张从 ${formatPrice(main.first_price)} 到高点 ${formatPrice(main.max_price)} 的涨幅约 ${gainPercent(main)}%，支持“龙头、有题材、有弹性”的判断。`,
          `散张最新 ${formatPrice(main.latest_price)} 较高点回撤约 ${drawdownPercent(main)}%，支持“弱市/其它赛道暴雷下会一路阴跌，不能急着重仓”的纪律。`,
          ...standardSupports
        ],
        experience_only: [
          '币商持仓成本、专业人士信号、主播观点、歇夏、真实消耗仍主要来自用户经验/观点记录；价格数据只能验证走势和弹性，不能直接证明承接。',
          '高溢价整刀靓号/魅力刀波动极端，用户已明确不做，不能拿来推导散张建仓纪律。'
        ],
        data_quality: [
          '散张记录最完整，应作为实战主线；标10带4/标10不带4记录从 2024-08 开始，点位少于散张，只能辅助观察方向和溢价收缩。',
          '纪念钞价格是参考成交价，非股票式收盘价；同一日可能存在不同成交区间，执行前仍需人工确认真实盘口。'
        ],
        action_bias: {
          primary_variant: '散张',
          auxiliary_variants: ['标10带4', '标10不带4'],
          excluded_variants: ['整刀靓号', '魅力刀', '其它高溢价靓号'],
          default_decision: '底仓/观察，只有价格继续压出安全边际或专业信号确认后才考虑分批建仓'
        },
        last_analyzed_at: '2026-05-31'
      };

      await dbRun(
        db,
        `UPDATE category_profiles
         SET extra_json = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [JSON.stringify(extra), profile.id]
      );
    }
  },
  {
    id: '20260531_010_create_product_archives',
    name: 'Create product archives',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS product_archives (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category_id INTEGER NOT NULL,
          category_name TEXT NOT NULL,
          object_id INTEGER NOT NULL,
          object_name TEXT NOT NULL,
          variant_id INTEGER,
          variant_name TEXT DEFAULT '',
          archive_name TEXT NOT NULL,
          position_level TEXT NOT NULL DEFAULT 'watch',
          one_sentence_judgment TEXT NOT NULL,
          raw_description TEXT,
          issue_info TEXT,
          theme_design TEXT,
          trading_process TEXT,
          risk_basis TEXT,
          experience_note TEXT,
          pending_questions TEXT,
          confidence TEXT NOT NULL DEFAULT 'unknown',
          status TEXT NOT NULL DEFAULT 'draft',
          note TEXT,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
          FOREIGN KEY (object_id) REFERENCES objects(id) ON DELETE RESTRICT,
          FOREIGN KEY (variant_id) REFERENCES variants(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS product_archive_stages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          archive_id INTEGER NOT NULL,
          stage_name TEXT NOT NULL,
          time_text TEXT,
          stage_type TEXT,
          price_start REAL,
          price_high REAL,
          price_low REAL,
          price_end REAL,
          stage_summary TEXT NOT NULL,
          action_rule TEXT,
          evidence_note TEXT,
          confidence TEXT NOT NULL DEFAULT 'rough',
          sort_order INTEGER NOT NULL DEFAULT 0,
          note TEXT,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (archive_id) REFERENCES product_archives(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_product_archives_master
          ON product_archives(category_id, object_id, variant_id, status, is_deleted);

        CREATE INDEX IF NOT EXISTS idx_product_archives_position
          ON product_archives(position_level, status, updated_at DESC);

        CREATE INDEX IF NOT EXISTS idx_product_archive_stages_archive
          ON product_archive_stages(archive_id, is_deleted, sort_order, id);
      `);
    }
  },
  {
    id: '20260531_011_seed_initial_product_archive_drafts',
    name: 'Seed initial product archive drafts',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'product_archives'))) return;
      if (!(await migrationTableExists(db, 'product_archive_stages'))) return;

      const findTarget = async (categoryName: string, objectName: string, variantName: string) => {
        const category = await dbGet<any>(
          db,
          "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
          [categoryName]
        );
        const object = category
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [category.id, objectName]
          )
          : null;
        const variant = object && variantName
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [object.id, variantName]
          )
          : null;
        if (!category || !object || (variantName && !variant)) return null;
        return { category, object, variant };
      };

      const seedArchive = async (input: {
        categoryName: string;
        objectName: string;
        variantName: string;
        positionLevel: string;
        judgment: string;
        rawDescription: string;
        issueInfo: string;
        themeDesign: string;
        tradingProcess: string;
        riskBasis: string;
        experienceNote: string;
        pendingQuestions: string;
        stage?: {
          name: string;
          time: string;
          type: string;
          summary: string;
          actionRule: string;
          evidenceNote: string;
        };
      }) => {
        const target = await findTarget(input.categoryName, input.objectName, input.variantName);
        if (!target) return;
        const existing = await dbGet<any>(
          db,
          `SELECT id FROM product_archives
           WHERE category_id = ?
             AND object_id = ?
             AND COALESCE(variant_id, 0) = COALESCE(?, 0)
             AND COALESCE(is_deleted, 0) = 0`,
          [target.category.id, target.object.id, target.variant?.id || null]
        );
        if (existing) return;
        const now = new Date().toISOString();
        const result = await new Promise<any>((resolve, reject) => {
          db.run(
            `INSERT INTO product_archives
              (category_id, category_name, object_id, object_name, variant_id, variant_name,
               archive_name, position_level, one_sentence_judgment, raw_description,
               issue_info, theme_design, trading_process, risk_basis, experience_note,
               pending_questions, confidence, status, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rough', 'draft', ?, 0, ?, ?)`,
            [
              target.category.id,
              target.category.name,
              target.object.id,
              target.object.name,
              target.variant?.id || null,
              target.variant?.name || '',
              [target.category.name, target.object.name, target.variant?.name].filter(Boolean).join(' / '),
              input.positionLevel,
              input.judgment,
              input.rawDescription,
              input.issueInfo,
              input.themeDesign,
              input.tradingProcess,
              input.riskBasis,
              input.experienceNote,
              input.pendingQuestions,
              '系统根据已有价格、原始价格、复盘和规则经验预生成草稿，后续需要用户补真实承接、发行量和模糊阶段细节。',
              now,
              now
            ],
            function (this: any, error: any) {
              if (error) reject(error);
              else resolve(this);
            }
          );
        });
        if (input.stage && result?.lastID) {
          await dbRun(
            db,
            `INSERT INTO product_archive_stages
              (archive_id, stage_name, time_text, stage_type, stage_summary, action_rule,
               evidence_note, confidence, sort_order, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'rough', 1, '', 0, ?, ?)`,
            [
              result.lastID,
              input.stage.name,
              input.stage.time,
              input.stage.type,
              input.stage.summary,
              input.stage.actionRule,
              input.stage.evidenceNote,
              now,
              now
            ]
          );
        }
      };

      await seedArchive({
        categoryName: '纪念币',
        objectName: '龙银币',
        variantName: '2025年信泰评级',
        positionLevel: 'main',
        judgment: '2025 龙银币以信泰评级为实战口径，裸币源头价加 100 作为参考，后续重点看银价、题材、评级溢价和回落承接。',
        rawDescription: '系统已有龙银币价格更新任务，源头为 2025 龙银币裸币，入库按信泰评级参考价=裸币+100。用户强调裸币有品相风险，实战不买裸币。',
        issueInfo: '发行价、发行总数、首发数量仍需用户补充；现有系统主要已有价格记录和信泰+100口径。',
        themeDesign: '龙题材，属于纪念币后续主力观察方向之一；具体设计、评级溢价和市场认可度还需用户补充。',
        tradingProcess: '已接入历史价格；用户提到发行后快速上行、回落、后续又可能受银价/题材/评级驱动。',
        riskBasis: '风险核心是裸币品相、银价下行、评级溢价收缩、高位追涨和承接不稳定。',
        experienceNote: '先用信泰评级口径，不把裸币价直接当可执行买入价。',
        pendingQuestions: '补发行总数、首发数量、首发热度、真实承接、关键阶段和币商成本线。',
        stage: {
          name: '首发后热度与回落再观察',
          time: '2025年发行后至当前',
          type: '首发脉冲 / 回落承接 / 银价驱动',
          summary: '用户指出这类品种可能先火热、再砸下去、后续又起来；龙银币裸币是典型，需要阶段化记录，不能把热度当静态属性。',
          actionRule: '不追高，优先等回落承接和银价环境确认；信泰评级口径按裸币+100参考。',
          evidenceNote: '来源：用户口述、龙银币价格记录、longyinbi.py 信泰+100 入库口径。'
        }
      });

      await seedArchive({
        categoryName: '纪念钞',
        objectName: '龙钞',
        variantName: '散张',
        positionLevel: 'watch',
        judgment: '龙钞只看标品，实战主看散张，标10辅助，高溢价靓号不做；当前以底仓和观察为主。',
        rawDescription: '龙钞是纪念钞核心标的，用户认为有龙头、题材、颜值、承接和真实消耗，但当前下跌受大环境和其它赛道暴雷影响。',
        issueInfo: '生肖纪念钞面值 20；其它原始价/市场口径以价格记录为主。',
        themeDesign: '龙题材，生肖纪念钞，文化共识和情绪溢价强。',
        tradingProcess: '历史价格显示散张从 33 拉到 102，再回到 52 附近；有弹性，也会在弱市中长时间阴跌。',
        riskBasis: '不要用整刀靓号/魅力刀推导散张纪律；执行前仍需确认真实成交和承接。',
        experienceNote: '底仓/观察，只有价格继续压出安全边际或专业信号确认后才考虑分批建仓。',
        pendingQuestions: '补币商成本线、专业人士信号、歇夏验证和真实消耗证据。',
        stage: {
          name: '强弹性后的弱市回落',
          time: '2024-2026',
          type: '常规趋势 / 弱市阴跌',
          summary: '散张历史价格支持“有题材弹性，但弱市可长期阴跌”的判断。',
          actionRule: '散张主看，标10辅助，靓号不做；只做分批建仓候选。',
          evidenceNote: '来源：龙钞散张、标10带4、标10不带4价格记录和画像历史价格验证摘要。'
        }
      });

      await seedArchive({
        categoryName: '纪念币',
        objectName: '工商卡',
        variantName: '2025年',
        positionLevel: 'watch',
        judgment: '2025 工商卡属于多因素叠加黑马案例，适合沉淀为 A 仓博黑马参考，不应机械套用为常态。',
        rawDescription: '系统已有 2025 工商龙复盘和原始价格历史；用户提到 530 成本后到 1800+ 卖出，是多因素叠加。',
        issueInfo: '现有原始价格历史记录 530、730、1071 等多个锚点，发行价/二次发售口径不唯一。',
        themeDesign: '卡类龙币，设计和同赛道重估对行情有影响。',
        tradingProcess: '曾出现高收益阶段，但后续也有纪律问题和回吐风险。',
        riskBasis: '规则经验指出发行价过高会削弱黑马潜力，同赛道后发定价会反向重估旧品。',
        experienceNote: '可作为黑马案例，不直接当常态；重点复盘触发条件、仓位和退出纪律。',
        pendingQuestions: '补当时真实首发数量、热度、成交体感、为什么能走出主升浪。',
        stage: {
          name: '多因素叠加黑马',
          time: '2025年银价起飞阶段',
          type: '资金炒作 / 银价驱动 / 题材扩散',
          summary: '低成本、题材、银价和市场情绪共同推动，后续需要拆成可复用和不可复制两部分。',
          actionRule: '只作为 A 仓博黑马研究样本，不作为重仓模板。',
          evidenceNote: '来源：2025工商龙复盘、原始价格历史、同赛道参考价重估规则。'
        }
      });

      await seedArchive({
        categoryName: '纪念币',
        objectName: '马年银币',
        variantName: '150g大黑马',
        positionLevel: 'watch',
        judgment: '150g 马年纪念币是高规格稀缺品错过样本：期货阶段真实收货/成交从 4200-4300 快速走到 6000+，后续爱藏实际成交到 12000，适合训练 A 仓黑马识别。',
        rawDescription: '这是 2026 丙午马年 150g 圆形银币/150g大黑马。用户确认开盘 4200-4300 是群里真实收货价和成交价，首发四五天左右仍处期货阶段；当时用户刚玩纪念币，不懂这个品类，精力在其它方向，6000+ 时觉得像忽悠接盘而没买。后续爱藏平台实际成交到 12000，用户帮别人卖过一枚现货 10000。',
        issueInfo: '原始价格历史记录官方价 3985、8000枚；错过复盘里记录发行价 3855。两种口径都保留：官方/发行锚点约 3855-3985，市场开盘 4200-4300。具体日期记不清，按首发后四五天、第二次发行等模糊阶段记录。',
        themeDesign: '马年生肖题材，150g 大规格，设计漂亮；兼具收藏、礼品和真实消耗需求。',
        tradingProcess: '低开后快速起飞：首发后四五天仍是期货，4200-4300 成交/收货；6000+ 时用户未敢接；后续上到 10000-12000。第二次发行时曾从 10000 出头回踩到 8000+，回踩不深，之后又拉升；当前弱市回落。',
        riskBasis: '高价稀缺品不能只因目标价夸张就判定为吹票。需要同时看发行量、设计题材、真实成交、收货价、平台成交、群内/一尘成交、直播间销售、收藏/礼品消耗和资金炒作。类似品更适合先进 A 仓候选，拆分证据后再决定是否参与。',
        experienceNote: '这条是“不会看稀缺性 + 害怕高位接盘 + 精力不在主线”的错过案例。关键不是追高，而是把听起来像吹牛的目标价拆成事实证据：真实收货、成交平台、承接来源、阶段位置、是否有二次发行回踩。',
        pendingQuestions: '后续可补：更精确的期货起飞日期、6000+ 时主要报价平台截图/群价、第二次发行时间、当前回落后的成交区间。',
        stage: {
          name: '期货低开后的主升浪错过',
          time: '首发后四五天至第二次发行后（具体日期模糊）',
          type: '期货首发脉冲 / 资金炒作 / 真实需求消耗 / 二次发行回踩',
          summary: '首发期货阶段四五天内仍在 4200-4300 真实成交/收货，6000+ 时用户因刚入门纪念币且担心接盘放弃。后续爱藏实际成交到 12000，用户帮别人卖过 10000；第二次发行出现 10000+ 到 8000+ 的浅回踩后继续拉升，说明真实承接和资金炒作同时存在。',
          actionRule: '未来遇到大规格、低发行量、设计好、真实收货持续上移的新品，不直接因目标价夸张否定；至少进入 A 仓候选，拆分真实成交、承接渠道、二次发行风险和回踩深度。',
          evidenceNote: '来源：用户确认的150g马年纪念币错过经历、错过复盘、商品原始价格历史；公开发行信息仅作为规格/发行量锚点。'
        }
      });
    }
  },
  {
    id: '20260601_001_create_plan_execution_events',
    name: 'Create plan execution events',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS plan_execution_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          plan_type TEXT NOT NULL,
          plan_id INTEGER NOT NULL,
          status_from TEXT,
          status_to TEXT NOT NULL,
          reason_code TEXT,
          reason_text TEXT,
          note TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_plan_execution_events_plan
          ON plan_execution_events(plan_type, plan_id, created_at DESC, id DESC);
      `);
    }
  },
  {
    id: '20260601_002_create_lucky_number_records',
    name: 'Create lucky number records',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS lucky_number_records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          product_name TEXT NOT NULL,
          number_code TEXT NOT NULL,
          year TEXT NOT NULL DEFAULT '2025年',
          raw_type TEXT NOT NULL DEFAULT '',
          rating_type TEXT NOT NULL DEFAULT '',
          rating_score TEXT NOT NULL DEFAULT '',
          source_raw TEXT,
          note TEXT,
          is_sold INTEGER NOT NULL DEFAULT 0,
          sold_at TEXT,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_lucky_number_records_lookup
          ON lucky_number_records(product_name, year, is_deleted, number_code);

        CREATE INDEX IF NOT EXISTS idx_lucky_number_records_updated
          ON lucky_number_records(is_deleted, updated_at DESC, id DESC);

        CREATE UNIQUE INDEX IF NOT EXISTS ux_lucky_number_records_active
          ON lucky_number_records(product_name, number_code, year, raw_type)
          WHERE is_deleted = 0;
      `);
    }
  },
  {
    id: '20260601_003_normalize_longchao_standard_10_references',
    name: 'Normalize Longchao standard 10 references',
    run: async (db: any) => {
      const updateVariantName = async (tableName: string, columnName = 'variant_name') => {
        if (!(await migrationTableExists(db, tableName))) return;
        await dbRun(
          db,
          `UPDATE ${quoteMigrationIdentifier(tableName)}
           SET ${quoteMigrationIdentifier(columnName)} = '标10不带4',
               updated_at = CURRENT_TIMESTAMP
           WHERE category_name = '纪念钞'
             AND object_name = '龙钞'
             AND ${quoteMigrationIdentifier(columnName)} = '标十无4'`
        );
        await dbRun(
          db,
          `UPDATE ${quoteMigrationIdentifier(tableName)}
           SET ${quoteMigrationIdentifier(columnName)} = '标10带4',
               updated_at = CURRENT_TIMESTAMP
           WHERE category_name = '纪念钞'
             AND object_name = '龙钞'
             AND ${quoteMigrationIdentifier(columnName)} = '标十'`
        );
      };

      if (await migrationTableExists(db, 'price_records')) {
        await dbRun(
          db,
          `UPDATE price_records
           SET variant = '标10不带4',
               updated_at = CURRENT_TIMESTAMP
           WHERE category = '纪念钞'
             AND object_name = '龙钞'
             AND variant = '标十无4'`
        );
        await dbRun(
          db,
          `UPDATE price_records
           SET variant = '标10带4',
               updated_at = CURRENT_TIMESTAMP
           WHERE category = '纪念钞'
             AND object_name = '龙钞'
             AND variant = '标十'`
        );
      }

      await updateVariantName('buying_plans');
      await updateVariantName('selling_plans');
      await updateVariantName('positions');
      await updateVariantName('ended_positions');
      await updateVariantName('sell_records');
      await updateVariantName('risk_check_records');
      await updateVariantName('risk_reviews');
      await updateVariantName('speculation_cycle_records');
      await updateVariantName('product_archives');
      await updateVariantName('original_price_records');
      await updateVariantName('source_mappings');

      if (await migrationTableExists(db, 'follows')) {
        const category = await dbGet<any>(
          db,
          "SELECT id FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
          ['纪念钞']
        );
        const object = category
          ? await dbGet<any>(
            db,
            "SELECT id FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [category.id, '龙钞']
          )
          : null;
        const standardWith4 = object
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [object.id, '标10带4']
          )
          : null;
        const standardNo4 = object
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [object.id, '标10不带4']
          )
          : null;

        if (category && object && standardNo4) {
          await dbRun(
            db,
            `DELETE FROM follows
             WHERE category_id = ?
               AND object_id = ?
               AND variant_name = '标十无4'
               AND EXISTS (
                 SELECT 1
                 FROM follows newer
                 WHERE newer.category_id = follows.category_id
                   AND newer.object_id = follows.object_id
                   AND newer.variant_id = ?
                   AND newer.id <> follows.id
               )`,
            [category.id, object.id, standardNo4.id]
          );
          await dbRun(
            db,
            `UPDATE follows
             SET variant_id = ?,
                 variant_name = ?
             WHERE category_id = ?
               AND object_id = ?
               AND variant_name = '标十无4'`,
            [standardNo4.id, standardNo4.name, category.id, object.id]
          );
        }

        if (category && object && standardWith4) {
          await dbRun(
            db,
            `DELETE FROM follows
             WHERE category_id = ?
               AND object_id = ?
               AND variant_name = '标十'
               AND EXISTS (
                 SELECT 1
                 FROM follows newer
                 WHERE newer.category_id = follows.category_id
                   AND newer.object_id = follows.object_id
                   AND newer.variant_id = ?
                   AND newer.id <> follows.id
               )`,
            [category.id, object.id, standardWith4.id]
          );
          await dbRun(
            db,
            `UPDATE follows
             SET variant_id = ?,
                 variant_name = ?
             WHERE category_id = ?
               AND object_id = ?
               AND variant_name = '标十'`,
            [standardWith4.id, standardWith4.name, category.id, object.id]
          );
        }
      }

      if (await migrationTableExists(db, 'abnormal_monitor_reads')) {
        await dbRun(
          db,
          `DELETE FROM abnormal_monitor_reads
           WHERE category_name = '纪念钞'
             AND object_name = '龙钞'
             AND variant_name = '标十无4'
             AND EXISTS (
               SELECT 1
               FROM abnormal_monitor_reads newer
               WHERE newer.read_key = REPLACE(abnormal_monitor_reads.read_key, '|标十无4|', '|标10不带4|')
             )`
        );
        await dbRun(
          db,
          `UPDATE abnormal_monitor_reads
           SET variant_name = '标10不带4',
               read_key = REPLACE(read_key, '|标十无4|', '|标10不带4|')
           WHERE category_name = '纪念钞'
             AND object_name = '龙钞'
             AND variant_name = '标十无4'`
        );
        await dbRun(
          db,
          `DELETE FROM abnormal_monitor_reads
           WHERE category_name = '纪念钞'
             AND object_name = '龙钞'
             AND variant_name = '标十'
             AND EXISTS (
               SELECT 1
               FROM abnormal_monitor_reads newer
               WHERE newer.read_key = REPLACE(abnormal_monitor_reads.read_key, '|标十|', '|标10带4|')
             )`
        );
        await dbRun(
          db,
          `UPDATE abnormal_monitor_reads
           SET variant_name = '标10带4',
               read_key = REPLACE(read_key, '|标十|', '|标10带4|')
           WHERE category_name = '纪念钞'
             AND object_name = '龙钞'
             AND variant_name = '标十'`
        );
      }
    }
  },
  {
    id: '20260602_001_add_category_profile_object_scope',
    name: 'Add object and variant scope to category profiles',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'category_profiles', 'object_name', 'TEXT');
      await ensureMigrationColumn(db, 'category_profiles', 'variant_name', 'TEXT');
      await dbExec(
        db,
        `CREATE INDEX IF NOT EXISTS idx_category_profiles_object
         ON category_profiles(category_name, object_name, variant_name, status, is_deleted)`
      );
    }
  },
  {
    id: '20260602_002_create_market_anchor_daily_prices',
    name: 'Create business market anchor daily prices',
    sql: `
      CREATE TABLE IF NOT EXISTS market_anchor_daily_prices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        symbol TEXT NOT NULL,
        name TEXT NOT NULL,
        market TEXT,
        asset_type TEXT NOT NULL DEFAULT 'precious_metal_anchor',
        trade_date TEXT NOT NULL,
        open REAL,
        high REAL,
        low REAL,
        close REAL,
        volume REAL,
        amount REAL,
        source TEXT NOT NULL,
        source_label TEXT,
        raw_json TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(symbol, trade_date, source)
      );

      CREATE INDEX IF NOT EXISTS idx_market_anchor_daily_symbol_date
        ON market_anchor_daily_prices(symbol, source, trade_date DESC);

      CREATE INDEX IF NOT EXISTS idx_market_anchor_daily_asset_date
        ON market_anchor_daily_prices(asset_type, trade_date DESC);
    `
  },
  {
    id: '20260602_003_add_precious_metal_market_task',
    name: 'Add business precious metal market update task',
    sql: `
      INSERT OR IGNORE INTO task_center_tasks
        (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
      VALUES
        (
          'precious_metal_market_update',
          '贵金属大盘行情更新',
          'market',
          'business',
          'precious_metal_market_update',
          1,
          '18:20',
          'every_day',
          34,
          '{"symbols":["XAUUSD","SGE_AGTD"],"task_timeout_minutes":30}',
          'pending',
          '每天拉取黄金现货和白银延期大盘价，写入生意侧行情锚点，不混入商品档口价格'
        );

      UPDATE task_center_tasks
      SET name = '贵金属大盘行情更新',
          domain = 'market',
          workspace = 'business',
          task_type = 'precious_metal_market_update',
          enabled = 1,
          schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN '18:20' ELSE schedule_time END,
          schedule_days = 'every_day',
          priority = 34,
          config_json = CASE
            WHEN config_json IS NULL OR config_json = '{}' OR config_json = '' THEN '{"symbols":["XAUUSD","SGE_AGTD"],"task_timeout_minutes":30}'
            ELSE config_json
          END,
          last_message = '每天拉取黄金现货和白银延期大盘价，写入生意侧行情锚点，不混入商品档口价格',
          updated_at = CURRENT_TIMESTAMP
      WHERE task_key = 'precious_metal_market_update';
    `
  },
  {
    id: '20260606_001_seed_business_boundary_cases',
    name: 'Seed business boundary case evidence',
    run: async (db: any) => {
      const now = new Date().toISOString();

      const upsertTreeCase = async (input: {
        title: string;
        track: string;
        projectName: string;
        reviewDate: string;
        treeType: string;
        summaryConclusion: string;
        background: string;
        judgmentAtThatTime: string;
        actionAtThatTime: string;
        laterOutcome: string;
        rootCauseType: string;
        exposedProblem: string;
        extractedLesson: string;
        shortLesson: string;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'tree_hanging_cases'))) return;
        const existing = await dbGet<any>(
          db,
          'SELECT id FROM tree_hanging_cases WHERE title = ? AND COALESCE(is_deleted, 0) = 0',
          [input.title]
        );
        const params = [
          input.title,
          input.track,
          input.projectName,
          input.reviewDate,
          input.treeType,
          input.summaryConclusion,
          input.background,
          input.judgmentAtThatTime,
          input.actionAtThatTime,
          input.laterOutcome,
          input.rootCauseType,
          input.exposedProblem,
          input.extractedLesson,
          input.shortLesson,
          input.note,
          now
        ];
        if (existing) {
          await dbRun(
            db,
            `UPDATE tree_hanging_cases
             SET title = ?, track = ?, project_name = ?, review_date = ?, tree_type = ?,
                 summary_conclusion = ?, background = ?, judgment_at_that_time = ?,
                 action_at_that_time = ?, later_outcome = ?, root_cause_type = ?,
                 exposed_problem = ?, extracted_lesson = ?, short_lesson = ?, note = ?,
                 updated_at = ?
             WHERE id = ?`,
            [...params, existing.id]
          );
          return;
        }
        await dbRun(
          db,
          `INSERT INTO tree_hanging_cases
            (title, track, project_name, review_date, tree_type, summary_conclusion,
             background, judgment_at_that_time, action_at_that_time, later_outcome,
             root_cause_type, exposed_problem, extracted_lesson, short_lesson, note,
             is_deleted, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [...params.slice(0, -1), now, now]
        );
      };

      const upsertCycleRecord = async (input: {
        categoryName: string;
        objectName: string;
        variantName: string;
        launchDate: string | null;
        officialPrice: number | null;
        openPrice: number | null;
        highPrice: number | null;
        lowPrice: number | null;
        currentPrice: number | null;
        openLevel: string;
        releaseQuantity: string;
        totalQuantity: string;
        firstReleaseQuantity: string;
        firstReleaseStatus: string;
        officialFirstRelease: string;
        marketBackground: string;
        cycleStage: string;
        cyclePattern: string;
        riseNature: string;
        mainParticipants: string;
        arrivalScale: string;
        supplyReleaseType: string;
        highLevelRealDemand: string;
        finalResult: string;
        futureActionRule: string;
        experienceTags: string;
        summary: string;
        lesson: string;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'speculation_cycle_records'))) return;
        const existing = await dbGet<any>(
          db,
          `SELECT id FROM speculation_cycle_records
           WHERE category_name = ?
             AND object_name = ?
             AND COALESCE(variant_name, '') = ?
           LIMIT 1`,
          [input.categoryName, input.objectName, input.variantName]
        );
        const values = [
          input.categoryName,
          input.objectName,
          input.variantName,
          input.launchDate,
          input.officialPrice,
          input.openPrice,
          input.highPrice,
          input.lowPrice,
          input.currentPrice,
          input.openLevel,
          input.releaseQuantity,
          input.totalQuantity,
          input.firstReleaseQuantity,
          input.firstReleaseStatus,
          input.officialFirstRelease,
          input.marketBackground,
          input.cycleStage,
          input.cyclePattern,
          input.riseNature,
          input.mainParticipants,
          input.arrivalScale,
          input.supplyReleaseType,
          input.highLevelRealDemand,
          input.finalResult,
          input.futureActionRule,
          input.experienceTags,
          input.summary,
          input.lesson,
          input.note,
          now
        ];
        if (existing) {
          await dbRun(
            db,
            `UPDATE speculation_cycle_records
             SET category_name = ?, object_name = ?, variant_name = ?, launch_date = ?,
                 official_price = ?, open_price = ?, high_price = ?, low_price = ?,
                 current_price = ?, open_level = ?, release_quantity = ?,
                 total_quantity = ?, first_release_quantity = ?, first_release_status = ?,
                 official_first_release = ?, market_background = ?, cycle_stage = ?,
                 cycle_pattern = ?, rise_nature = ?, main_participants = ?,
                 arrival_scale = ?, supply_release_type = ?, high_level_real_demand = ?,
                 final_result = ?, future_action_rule = ?, experience_tags = ?,
                 summary = ?, lesson = ?, note = ?, updated_at = ?
             WHERE id = ?`,
            [...values, existing.id]
          );
          return;
        }
        await dbRun(
          db,
          `INSERT INTO speculation_cycle_records
            (category_name, object_name, variant_name, launch_date, official_price,
             open_price, high_price, low_price, current_price, open_level,
             release_quantity, total_quantity, first_release_quantity,
             first_release_status, official_first_release, market_background,
             cycle_stage, cycle_pattern, rise_nature, main_participants,
             arrival_scale, supply_release_type, high_level_real_demand,
             final_result, future_action_rule, experience_tags, summary, lesson,
             note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...values.slice(0, -1), now, now]
        );
      };

      const findTarget = async (categoryName: string, objectName: string, variantName: string) => {
        const category = await dbGet<any>(
          db,
          "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
          [categoryName]
        );
        if (!category) return null;
        const object = await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [category.id, objectName]
        );
        if (!object) return null;
        const variant = variantName
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [object.id, variantName]
          )
          : null;
        if (variantName && !variant) return null;
        return { category, object, variant };
      };

      const upsertArchive = async (input: {
        categoryName: string;
        objectName: string;
        variantName: string;
        archiveName: string;
        positionLevel: string;
        judgment: string;
        rawDescription: string;
        issueInfo: string;
        themeDesign: string;
        tradingProcess: string;
        riskBasis: string;
        experienceNote: string;
        pendingQuestions: string;
        confidence: string;
        status: string;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'product_archives'))) return null;
        const target = await findTarget(input.categoryName, input.objectName, input.variantName);
        const existing = await dbGet<any>(
          db,
          'SELECT id FROM product_archives WHERE archive_name = ? AND COALESCE(is_deleted, 0) = 0',
          [input.archiveName]
        );
        if (existing) {
          await dbRun(
            db,
            `UPDATE product_archives
             SET archive_name = ?, position_level = ?, one_sentence_judgment = ?,
                 raw_description = ?, issue_info = ?, theme_design = ?,
                 trading_process = ?, risk_basis = ?, experience_note = ?,
                 pending_questions = ?, confidence = ?, status = ?, note = ?,
                 updated_at = ?
             WHERE id = ?`,
            [
              input.archiveName,
              input.positionLevel,
              input.judgment,
              input.rawDescription,
              input.issueInfo,
              input.themeDesign,
              input.tradingProcess,
              input.riskBasis,
              input.experienceNote,
              input.pendingQuestions,
              input.confidence,
              input.status,
              input.note,
              now,
              existing.id
            ]
          );
          return existing.id;
        }
        if (!target) return null;
        await dbRun(
          db,
          `INSERT INTO product_archives
            (category_id, category_name, object_id, object_name, variant_id, variant_name,
             archive_name, position_level, one_sentence_judgment, raw_description,
             issue_info, theme_design, trading_process, risk_basis, experience_note,
             pending_questions, confidence, status, note, is_deleted, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            target.category.id,
            target.category.name,
            target.object.id,
            target.object.name,
            target.variant?.id || null,
            target.variant?.name || '',
            input.archiveName,
            input.positionLevel,
            input.judgment,
            input.rawDescription,
            input.issueInfo,
            input.themeDesign,
            input.tradingProcess,
            input.riskBasis,
            input.experienceNote,
            input.pendingQuestions,
            input.confidence,
            input.status,
            input.note,
            now,
            now
          ]
        );
        const created = await dbGet<any>(
          db,
          'SELECT id FROM product_archives WHERE archive_name = ? AND COALESCE(is_deleted, 0) = 0',
          [input.archiveName]
        );
        return created?.id || null;
      };

      const upsertStage = async (archiveId: number | null, input: {
        stageName: string;
        timeText: string;
        stageType: string;
        priceStart: number | null;
        priceHigh: number | null;
        priceLow: number | null;
        priceEnd: number | null;
        summary: string;
        actionRule: string;
        evidenceNote: string;
        confidence: string;
        sortOrder: number;
        note: string;
      }) => {
        if (!archiveId || !(await migrationTableExists(db, 'product_archive_stages'))) return;
        const existing = await dbGet<any>(
          db,
          `SELECT id FROM product_archive_stages
           WHERE archive_id = ? AND stage_name = ? AND COALESCE(is_deleted, 0) = 0`,
          [archiveId, input.stageName]
        );
        const values = [
          archiveId,
          input.stageName,
          input.timeText,
          input.stageType,
          input.priceStart,
          input.priceHigh,
          input.priceLow,
          input.priceEnd,
          input.summary,
          input.actionRule,
          input.evidenceNote,
          input.confidence,
          input.sortOrder,
          input.note,
          now
        ];
        if (existing) {
          await dbRun(
            db,
            `UPDATE product_archive_stages
             SET archive_id = ?, stage_name = ?, time_text = ?, stage_type = ?,
                 price_start = ?, price_high = ?, price_low = ?, price_end = ?,
                 stage_summary = ?, action_rule = ?, evidence_note = ?,
                 confidence = ?, sort_order = ?, note = ?, updated_at = ?
             WHERE id = ?`,
            [...values, existing.id]
          );
          return;
        }
        await dbRun(
          db,
          `INSERT INTO product_archive_stages
            (archive_id, stage_name, time_text, stage_type, price_start, price_high,
             price_low, price_end, stage_summary, action_rule, evidence_note,
             confidence, sort_order, note, is_deleted, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [...values.slice(0, -1), now, now]
        );
      };

      await upsertCycleRecord({
        categoryName: '泡泡玛特',
        objectName: '联名中娃',
        variantName: '三丽鸥/世界杯联名款',
        launchDate: '2026-03',
        officialPrice: 599,
        openPrice: 610,
        highPrice: 620,
        lowPrice: 540,
        currentPrice: 540,
        openLevel: '低开/微溢价',
        releaseQuantity: '未知',
        totalQuantity: '未知',
        firstReleaseQuantity: '未知',
        firstReleaseStatus: '已发售',
        officialFirstRelease: '未知',
        marketBackground: '泡泡玛特二级市场弱市，官方持续放货，真实消耗不足。',
        cycleStage: '破发钝化',
        cyclePattern: '低开失败 + 联名溢价失效 + 官方持续放货',
        riseNature: '联名轻微溢价，不是资金拉盘。',
        mainParticipants: '真实消费者、少量二级市场参与者',
        arrivalScale: '持续放货',
        supplyReleaseType: '官方一直放货，真实需求随时能买。',
        highLevelRealDemand: '中娃消耗弱于小娃和吊卡，体积大，不能挂包，真实需求不足。',
        finalResult: '开盘只加十几块，很快破发，后续约540附近。没有暴涨过也很难暴跌，因为没人高位囤货、没人集中砸盘，真正有需求的人随时可以买。',
        futureActionRule: '弱市普通/联名中娃低开不代表机会。没有真实热度、官方持续放货、形态消耗弱时，轻微溢价也不碰；这种品更可能是钝化阴跌，不是瀑布暴跌。',
        experienceTags: '低开失败,弱市低承接,联名溢价失效,官方持续放货,形态消耗弱,钝化阴跌,非暴涨品不瀑布',
        summary: '三丽鸥中娃和 Labubu 世界杯联名款是低开失败样本：原价599，比普通中娃贵100，开盘只加十几块，二级市场弱、官方持续放货、中娃消耗弱，最终破发到约540。',
        lesson: '低开不是机会本身。弱市里如果没有真实热度和承接，官方又持续放货，设计/联名只能轻微加分，不能支撑二级溢价。',
        note: '用户口述模糊案例；日期、精确价格和具体款式可后续补。'
      });

      await upsertCycleRecord({
        categoryName: '泡泡玛特',
        objectName: 'LABUBU系列',
        variantName: '3.0',
        launchDate: '2025-05',
        officialPrice: 596,
        openPrice: null,
        highPrice: 5000,
        lowPrice: null,
        currentPrice: null,
        openLevel: '轻微溢价后',
        releaseQuantity: '先控货，后多轮预售/铺货',
        totalQuantity: '未知',
        firstReleaseQuantity: '未知',
        firstReleaseStatus: '首发后爆火',
        officialFirstRelease: '未知',
        marketBackground: '国外明星带火、官方控货、千岛拉盘、全品类情绪共振。',
        cycleStage: '官方天量铺货后二级市场熊市',
        cyclePattern: '现象级强市拉盘 + 有限补货可消化 + 系列级无限放货反杀',
        riseNature: '明星带火/控货错配/千岛资金拉盘/真实粉丝承接共振',
        mainParticipants: '国外明星、线下玩家、千岛资金、粉丝、囤货者、二级市场参与者',
        arrivalScale: '线上线下长期随便买',
        supplyReleaseType: '前期有限补货可消化，后期 Labubu 三兄弟及其它娃进入官方无限制放货，线上线下长期随便买',
        highLevelRealDemand: '前期不只是千岛承接，也有粉丝真实购买、市场囤货和二级真实承接；后期无限制放货后溢价被供给打穿，但 Labubu 本体需求很硬，破发后仍有人原价购买。',
        finalResult: '高溢价分水岭出现在炒作后：整端从3000+补货一次砸到约2200，2200维持不到1天后继续陆续下跌；官方后续补预售仍有少量溢价。真正转折点不是只有3.0，而是 Labubu 三兄弟和其它相关娃都进入官方无限制放货，线上线下随便买且长期天天卖，随后又打击抖音非授权直播间，3.0、Labubu 三兄弟和整个泡泡玛特二级市场都被重创。',
        futureActionRule: '强市里有限补货不等于摁死，只要真实承接、粉丝购买、市场囤货和跑货速度还在，可以快进快出；但一旦出现系列级别官方无限制放货、线上线下随便买、连续天天卖，或非授权直播间被打击，就不是普通补货，而是供给结构和二级渠道同时反转，必须大幅降级、停止囤货、优先出货。若本体需求很硬，破发后仍可能有人原价买，但这只能说明真实消耗存在，不能说明二级溢价安全。',
        experienceTags: '现象级爆火,强市补货可消化,真实承接,粉丝真买,市场囤货,高溢价分水岭,补货砸盘,系列级无限制放货,Labubu三兄弟,线上线下随便买,非授权直播间打击,二级渠道失效,供给结构反转,真实消耗硬,原价需求仍在',
        summary: 'LABUBU 3.0 是“强市补货能消化，但系列级无限制放货会反杀”的核心样本。前期高热度、高溢价和真实承接让补货没有立刻打死行情，3000+补货砸到2200后仍能维持短暂溢价；但后期官方为了赚钱持续无限制放货，覆盖 Labubu 三兄弟和其它相关娃，线上线下长期随便买，再叠加打击抖音非授权直播间，二级市场的承接和渠道一起失效。这个品本体确实硬，破发后仍有人原价买，但二级炒作溢价已经不是同一套逻辑。',
        lesson: '判断补货不能只看“有没有补”，要看补货是否有限、是否连续、是否从单品变成系列级无限放货、是否线上线下长期随便买、是否还存在真实承接和二级渠道。强市有限补货可消化；系列级无限制放货 + 非授权直播渠道被打击，是泡泡玛特二级市场的摁死信号。真实消耗很硬只能保护原价附近需求，不能保护高溢价。',
        note: '用户口述模糊案例；关键价格锚：整端3000+后补货砸到约2200，2200维持不足1天后继续下跌；具体日期待补。'
      });

      await upsertTreeCase({
        title: '泡泡玛特便利店吊卡挂树案例',
        track: '泡泡玛特',
        projectName: '泡泡玛特便利店吊卡',
        reviewDate: '2025-08-01',
        treeType: '无限放货/慢跌未跑',
        summaryConclusion: '便利店吊卡是高开继续飞但最终挂树的极端强市样本：强市、量少和资金炒作可以把高开继续推高，但后续大规模无限制放货会让供给结构反转，二级价格快速坍塌；赚到必须按计划出，慢跌更要出。',
        background: '泡泡玛特最火阶段推出便利店吊卡，原价约99/199（待确认），首发就是高开，开盘1700+；后续因为量少、资金炒作和强市情绪，一路拉到5000左右，把空军拉爆。国内关店前一天仍在拉升，千岛999卖不动因为有人卡了几百单；国外开售后大规模无限制放货，供给结构反转，价格一路下跌。',
        judgmentAtThatTime: '当时容易把强市、量少和资金拉盘理解成还能继续飞，觉得按当时900左右的行情跑还有得赚，对后续大规模无限制放货的杀伤力判断不够。',
        actionAtThatTime: '慢跌没有及时大比例出货，后面从便利店开始被泡泡玛特背刺。',
        laterOutcome: '大规模无限制放货后，价格一路下跌，最终跌到约100/最低补货价附近，只能在很低的位置处理。',
        rootCauseType: '供给结构误判/执行问题',
        exposedProblem: '没有把“大规模无限制放货”当成根本逻辑变化，也没有把慢跌当成风险释放过程，错把还能赚钱当成继续等待的理由。',
        extractedLesson: '高开继续飞只可能是极端强市例外，不能作为常规追高依据；凡是非理性暴涨的品种，唯一正确动作是按计划出货；如果出现大规模无限制放货，供给结构已经变了，慢跌时即使不全出也要出大部分。',
        shortLesson: '高开飞得越狠，放货后跌得越狠；慢跌更要跑。',
        note: '用于“高开但继续飞”边界案例；不是普通追高许可，而是极端强市反面教材。'
      });

      const earthArchiveId = await upsertArchive({
        categoryName: '纪念币',
        objectName: '地球币',
        variantName: '500g',
        archiveName: '地球币500g弱市高金额低开未破发案例',
        positionLevel: 'do_not',
        judgment: '弱市里大克重高金额品天然降级，后续2.4-2.6万有承接也不改变当时风控摁死的合理性。',
        rawDescription: '用户口述新鲜案例：地球币，银币，2026年5月左右发生。500g地球币，面值150元，发行价20000（包含金币5000）。当时贵金属黄金白银处于弱市，总数2000，首发800。刚开始发售时有人溢价几百兜底，后来行情不好，兜底费降到约200。开盘从21000砸到20500闷包，属于低开；砸了几个小时后慢慢拉升到22000左右，后续涨到2.4-2.6万并且24000左右确实能卖出去。用户判断数量少，可能存在资金控盘或集中收货因素，但没有直接证据。',
        issueInfo: '发行价20000包含金币5000；面值150；总数2000、首发800；具体发行日、金币/银币组合口径和当前成交样本待补。',
        themeDesign: '题材还行，设计一般。大克重高金额品更依赖强市、资金承接和题材强度，不能按小规格低开黑马逻辑处理。',
        tradingProcess: '发售初期有几百元溢价兜底，弱市下兜底费降到约200；开盘从21000砸到20500闷包，低开后几个小时逐步拉升到22000附近，后续2.4-2.6万有成交承接。',
        riskBasis: '弱市 + 500g大克重 + 20000级别高金额 + 设计一般，是天然降级组合。即使首发800、总量2000、没有破发，后续甚至有人收、价格涨到约2.6万，也只能说明后面可能有资金或承接进来，不代表当时具备适合介入的风险收益比。数量少可能存在资金控盘或集中收货，但目前没有直接证据，不能把“可能控盘”写成确定判断。即使现在24000左右确实能卖出去，也只能说明当前有成交承接，不代表当时20000级别大金额投入的风险收益比合格。',
        experienceNote: '这条是风控摁死但后续市场走强的反事后诸葛亮案例。风控不是判断后面一定不会涨，而是判断这笔钱是否值得冒这个风险。如果重来一次，在当时弱市、大克重、高金额、设计一般、收益弹性不确定的条件下，仍然选择不碰。',
        pendingQuestions: '待补：准确发行日期、开盘成交截图、20500闷包成交依据、22000/24000/26000成交证据、是否有评级/首评因素、金币5000口径是否独立计算。',
        confidence: 'rough',
        status: 'active',
        note: '用户未参与，风控摁死。核心口径：结果涨了不等于当时应该做，有机会不等于值得做；当前24000可卖、疑似有资金控盘但无证据。'
      });
      await upsertStage(earthArchiveId, {
        stageName: '后续2.4-2.6万有承接但不推翻风控',
        timeText: '2026年6月初，后续行情更新',
        stageType: '反事后诸葛亮 / 大金额承接',
        priceStart: 22000,
        priceHigh: 26000,
        priceLow: 24000,
        priceEnd: 24000,
        summary: '后续地球币涨到约2.4-2.6万，并且24000左右确实能卖出去。用户判断数量少，可能存在资金控盘或集中收货因素，但没有直接证据。这个结果说明市场后续有承接，不代表当时风控摁死是错的。',
        actionRule: '风控看的是当时可见条件和风险收益比，不用后续涨跌倒推对错。同样场景再来一次，即使知道后续能卖到24000-26000，仍然不碰，因为单价太高、资金占用大、风险与收益不成正比。',
        evidenceNote: '用户口述更新：当前约2.4-2.6万，24000左右能卖；疑似后续资金控盘/集中收货，但无证据。用户明确表示同样场景仍选择风控。',
        confidence: 'rough',
        sortOrder: 50,
        note: '重要样本：结果赚钱不等于决策正确；可能控盘只能记为待证据判断，不能当放行依据。'
      });

      const gongshangArchiveId = await upsertArchive({
        categoryName: '纪念币',
        objectName: '工商卡',
        variantName: '2026年',
        archiveName: '2026工商卡低开首评闷包A仓案例',
        positionLevel: 'main',
        judgment: '弱市低开但具备首评窗口、题材颜值和闷包赌号预期，适合A仓参与；窗口结束和放货后溢价会自然回落。',
        rawDescription: '用户口述实战案例：2026工商纪念币，约2026年3月。背景是白银暴跌，其它纪念币也从高位跌下来，市场情绪恐慌。这个品是首发，总数约5万，首发应该约9000，可以做首评，颜值题材都不错，属于龙银币体系，设计也还行。用户喊人抽签，群里有人中签后轻微溢价收了3个闷包，成本约1050；开出一个金马卖了2200，另外两个普通号。',
        issueInfo: '总量约5万，首发约9000，具体发行日和首发数量待确认；价格记录已有2026-03-26至2026-04-17闷包走势。',
        themeDesign: '龙银币/工商卡，题材颜值不错，设计还行；首发可评级、首评窗口和靓号预期是核心加分。',
        tradingProcess: '低开后闷包价格一路上涨，基本一天涨100左右，从950附近涨到1550-1600附近后涨不动。闷包和裸币价差大，核心原因是闷包赌号和首评预期。连续几天上涨后，再收已来不及首评，窗口结束后价格自然回落；后续量大、其它银行发行、智能卡多银行渠道同时放货，也包含26工商龙后期放货，最终干破发。',
        riskBasis: '这条不是无脑黑马，而是窗口型机会：弱市低开提供安全垫，首评/闷包/靓号提供弹性。但总量5万、后续多银行渠道放货、首评窗口过期后，闷包溢价会坍塌。风控应允许A仓、小仓、原价抽签或轻微溢价，不允许后排追高。闷包赔率不能只看“有没有可能开靓号”，要看闷包和裸币价差、首评窗口、炒作阶段和普通品自身溢价。靓号要卖出很高价格，通常需要叠加首评、炒作、强市、热度、普通品本身有溢价、设计颜值在线等条件；如果只是普通/破发阶段，普通靓号溢价会明显收缩。极稀缺号码属于例外，如通天8、通天6，不管行情和品种都值钱，但概率极低，不能作为拆闷包的常规收益模型。2026年这次多银行几乎同时放货也是慢跌挂树样本：弱市里短短几天十几万枚货进入市场，期货早期轻微溢价不能代表实物到货后的真实承接；题材好、设计好也无法对抗集中供给。',
        experienceNote: '关键经验：有首评窗口的低开闷包可以A仓试错，但必须抢早期窗口；当价格连续涨几天、到1550-1600涨不动、再收来不及首评时，就不能继续追。拆闷包的第一原则是先看普通号兜底和价差。闷包与裸币差价小时，普通号亏损有限，可以用A仓赌首评/靓号弹性；闷包与裸币差价过大、首评窗口接近结束、炒作情绪透支时，就算有机会开出金马，也不划算。金马卖2200是窗口期个例，不能外推成稳定玩法。如果一个品遇到弱市、多银行/多渠道集中放货、短期供应量巨大，到货后价格一路阴跌，就不能用“颜值题材不错”安慰自己。',
        pendingQuestions: '待补：准确发行日期、首发数量是否9000、普通号后续处理价格、金马卖出平台/成交日期、其它银行放货具体日期。',
        confidence: 'rough',
        status: 'active',
        note: '用户真实参与案例。用于校准纪念币新品风控：弱市不等于全摁死，低开+首评+闷包弹性可A仓，但窗口结束必须退出。靓号高价需要多条件共振；极稀缺号独立于行情，但概率低到不能当模型。'
      });
      await upsertStage(gongshangArchiveId, {
        stageName: '轻微溢价收3个闷包',
        timeText: '低开后早期窗口',
        stageType: 'A仓实操 / 闷包赌号',
        priceStart: 1050,
        priceHigh: 2200,
        priceLow: null,
        priceEnd: null,
        summary: '用户喊人抽签，群里有人中签后轻微溢价收了3个闷包，成本约1050。开出一个金马，卖了2200；另外两个是普通号。这个金马只能当个例，它反映的是炒作/首评窗口里靓号溢价被放大的状态，不代表所有闷包平均收益。靓号高价需要首评、炒作、强市、热度、普通品有溢价和靓号属性叠加。',
        actionRule: '这种机会只适合A仓和小数量试错；开出靓号要果断兑现，不能把偶发好号当成常态收益，也不能用金马高价去倒推闷包平均胜率。拆包纪律：低价闷包、普通号下行有限时才适合拆；闷包价格高、和裸币差距大时不适合拆。除通天6/8等极稀缺号外，不能因为存在靓号概率就高价拆包。',
        evidenceNote: '用户真实交易口述；金马卖出价2200，成本约1050。普通/破发阶段若闷包约800、裸币约750，金马大概约1100；通天8、通天6等极稀缺号码不看行情也值钱，但概率极低，不进入常规赔率。',
        confidence: 'rough',
        sortOrder: 20,
        note: '靓号赔率只服务A仓纪律，不作为稳定收益模型。'
      });
      await upsertStage(gongshangArchiveId, {
        stageName: '多银行集中放货慢跌挂树',
        timeText: '2026年3月下旬至今，几家银行几乎同时发售后',
        stageType: '弱市集中放货 / 慢跌挂树',
        priceStart: 1600,
        priceHigh: 1600,
        priceLow: 950,
        priceEnd: 950,
        summary: '这次不是单个工商卡的问题，而是几家银行几乎同时放货，短短几天十几万枚货进入市场。期货一开始还有轻微溢价，但到货后一路阴跌到现在。弱市本身承接差，叠加集中放货后，设计好看、题材好也没用。',
        actionRule: '弱市中遇到多银行/多渠道集中放货，不能只看颜值题材和期货轻微溢价；到货前后应优先减仓或不追。慢跌不是还能等等，而是承接持续被供给消耗。',
        evidenceNote: '用户口述补充；本地价格记录可见2026工商卡闷包1600后逐步跌回950，智能卡/农行卡等也有零散价格记录。具体十几万枚总量和各银行放货节奏待补。',
        confidence: 'rough',
        sortOrder: 60,
        note: '用于“慢跌挂树”边界：弱市集中放货比单品题材更重要。'
      });

      await upsertTreeCase({
        title: '2026多银行纪念币集中放货慢跌挂树案例',
        track: '纪念币',
        projectName: '工商卡/智能卡/农行卡等多银行龙银币',
        reviewDate: '2026-06-06',
        treeType: '弱市集中放货/慢跌挂树',
        summaryConclusion: '弱市里几家银行几乎同时发售，短短几天十几万枚货砸进市场，期货一开始还有轻微溢价，但到货后一路阴跌到现在。设计好看、题材好也扛不住弱市和集中供给。',
        background: '当时整体就是弱市，几家银行又几乎同时放货，市场承接本来就弱，短时间十几万枚供应集中释放。期货早期仍有轻微溢价，容易让人误以为还有承接，但这只是到货前的短期价格。',
        judgmentAtThatTime: '如果只看题材、颜值或期货轻微溢价，容易低估“弱市 + 多渠道集中放货”的杀伤力。真正要看的不是单品好不好，而是市场能不能消化短期供给。',
        actionAtThatTime: '这种结构下不能因为设计好看、题材不错或期货有轻微溢价就追；如果已经参与，到货前后要优先跑，不能等阴跌慢慢确认。',
        laterOutcome: '等实物到货后，价格一路阴跌到现在。弱市承接被几家银行集中放货打穿，设计和题材都失效。',
        rootCauseType: '供给集中/弱市承接不足',
        exposedProblem: '没有把短时间十几万枚集中放货当成核心风险，也容易把期货轻微溢价误判成真实承接。慢跌不是安全，而是承接持续变弱。',
        extractedLesson: '弱市里多渠道集中放货是慢跌挂树信号。题材好、设计好只能加分，不能对抗供给集中和承接不足；期货轻微溢价不等于到货后还能卖。遇到这种结构，宁可少赚，也不能恋战。',
        shortLesson: '弱市集中放货，题材再好也要跑。',
        note: '用户口述案例；具体涉及银行、总发行量、各渠道放货日期和当前价格可后续补证。'
      });
    }
  },
  {
    id: '20260607_001_create_market_assist_rules',
    name: 'Create market assist rules for precious metal planning discipline',
    sql: `
      CREATE TABLE IF NOT EXISTS market_assist_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asset_symbol TEXT NOT NULL,
        asset_label TEXT NOT NULL,
        rule_group TEXT NOT NULL,
        group_label TEXT NOT NULL,
        rule_key TEXT NOT NULL,
        rule_name TEXT NOT NULL,
        rule_type TEXT NOT NULL DEFAULT 'threshold',
        priority TEXT NOT NULL DEFAULT 'medium',
        threshold_json TEXT NOT NULL DEFAULT '{}',
        action_hint TEXT,
        display_order INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        note TEXT,
        evidence_window TEXT,
        source_note TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(asset_symbol, rule_group, rule_key)
      );

      CREATE INDEX IF NOT EXISTS idx_market_assist_rules_scope
        ON market_assist_rules(asset_symbol, rule_group, status, display_order);

      INSERT OR IGNORE INTO market_assist_rules
        (asset_symbol, asset_label, rule_group, group_label, rule_key, rule_name, rule_type, priority, threshold_json, action_hint, display_order, status, note, evidence_window, source_note)
      VALUES
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'extreme_volatility',
          '极端高波动',
          'state_gate',
          'high',
          '{"window_intervals":20,"close_points":21,"score_gte":3,"logic":"hit_at_least_3_of_4","conditions":[{"metric":"avg_abs_daily_return","gte_percent":3},{"metric":"daily_return_std","gte_percent":4.5},{"metric":"high_low_range_20_intervals","gte_percent":35},{"metric":"days_abs_return_gte_4pct","gte_days":6}]}',
          '买入权限关闭，卖出纪律打开；只处理仓位，不新增仓位。',
          10,
          'active',
          '极端高波动不是预测区，是纪律区。有仓按梯子卖或减仓，暴跌后禁止接飞刀，等高波动解除和结构修复后再评估买入。',
          '2026白银极端波动轮次：2026-01-05 至 2026-04-20',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'fast_rise',
          '暴涨',
          'threshold',
          'high',
          '{"logic":"any","daily_return_gte_percent":6,"return_3d_gte_percent":10,"return_5d_gte_percent":15}',
          '有仓开始卖出纪律；无仓禁止追涨。',
          20,
          'active',
          '暴涨先想卖，不把短线加速当永久趋势。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'overheat_rise',
          '连续暴涨/过热',
          'threshold',
          'high',
          '{"logic":"any","return_5d_gte_percent":20,"return_20d_gte_percent":35}',
          '卖出优先，至少减波段仓；不再幻想继续直线飞。',
          30,
          'active',
          '连续暴涨属于利润兑现区，尤其配合实物端加价抢收、讨论热度爆炸时。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'fast_drop',
          '暴跌',
          'threshold',
          'high',
          '{"logic":"any","daily_return_lte_percent":-5,"return_3d_lte_percent":-10,"return_5d_lte_percent":-12}',
          '买入权限关闭，先防接飞刀。',
          40,
          'active',
          '暴跌不是便宜提醒，是风险闸门。等止跌结构和实物端承接恢复。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'falling_knife',
          '极端暴跌/飞刀',
          'threshold',
          'high',
          '{"logic":"any","daily_return_lte_percent":-8,"return_3d_lte_percent":-15,"return_5d_lte_percent":-20}',
          '绝对不补仓，等结构修复。',
          50,
          'active',
          '飞刀状态下不讨论抄底，只讨论已有仓位、现金和风险。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'slow_decline',
          '阴跌',
          'threshold',
          'medium',
          '{"logic":"all","return_10d_lte_percent":-5,"down_days_10d_gte":6,"max_single_day_drop_gt_percent":-6}',
          '慢刀子割肉，不能抄底；有仓考虑慢慢出。',
          60,
          'active',
          '阴跌比单日暴跌更磨人，不能因为没有崩盘就当安全。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'sideways',
          '横盘',
          'threshold',
          'medium',
          '{"logic":"all","abs_return_10d_lte_percent":2.5,"range_10d_lte_percent":8}',
          '真横盘才允许观察，不急着动作。',
          70,
          'active',
          '横盘要同时看净涨跌和振幅，只是跌慢了不等于横盘。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'medium_sideways',
          '中期横盘',
          'threshold',
          'low',
          '{"logic":"all","abs_return_20d_lte_percent":4,"range_20d_lte_percent":12}',
          '中期安静区才观察，2026 这轮几乎没出现。',
          80,
          'active',
          '中期横盘要求更严，防止把高波动后的弱势拉扯误判成盘整。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'healthy_pullback',
          '回踩不破',
          'structure',
          'medium',
          '{"logic":"all","drawdown_from_recent_high_between_percent":[5,12],"no_effective_break_ma":["MA20","MA60"],"recover_within_days":[3,5],"excluded_states":["extreme_volatility","falling_knife"]}',
          '才算健康回踩；暴跌和极端高波动下不适用。',
          90,
          'active',
          '回踩不破必须排除飞刀状态，需要看均线、恢复速度和实物端承接，不是跌了一截就叫回踩。',
          '2026白银波动样本',
          '由 SGE_AGTD 2025-12-01 至 2026-06-05 历史数据反推'
        );
    `
  },
  {
    id: '20260607_002_calibrate_silver_high_volatility_rule',
    name: 'Add calibrated high volatility rule for silver swing planning',
    sql: `
      INSERT INTO market_assist_rules
        (asset_symbol, asset_label, rule_group, group_label, rule_key, rule_name, rule_type, priority, threshold_json, action_hint, display_order, status, note, evidence_window, source_note)
      VALUES
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'high_volatility',
          '高波动',
          'state_gate',
          'high',
          '{"window_intervals":20,"close_points":21,"score_gte":3,"logic":"hit_at_least_3_of_4","conditions":[{"metric":"avg_abs_daily_return","gte_percent":2},{"metric":"daily_return_std","gte_percent":3},{"metric":"high_low_range_20_intervals","gte_percent":20},{"metric":"days_abs_return_gte_4pct","gte_days":3}],"excluded_states":["extreme_volatility"]}',
          '买入降权，不开大仓；有仓按纪律管理，等波动冷却和结构修复。',
          15,
          'active',
          '高波动不是普通横盘，也不是极端纪律区。它更像冷却/警戒区：可以观察和复盘，但不能把短暂反弹或两三天横住当成安全。',
          '2011、2020、2026 白银高波动样本；2026-05-18 至 2026-06-05 仍处高波动冷却区',
          '由 SGE_AGTD 2006-10-30 至 2026-06-05 历史数据校准；极端高波动命中 5 段，高波动用于承接极端前后和当前冷却段'
        )
      ON CONFLICT(asset_symbol, rule_group, rule_key) DO UPDATE SET
        rule_name = excluded.rule_name,
        rule_type = excluded.rule_type,
        priority = excluded.priority,
        threshold_json = excluded.threshold_json,
        action_hint = excluded.action_hint,
        display_order = excluded.display_order,
        status = excluded.status,
        note = excluded.note,
        evidence_window = excluded.evidence_window,
        source_note = excluded.source_note,
        updated_at = CURRENT_TIMESTAMP;
    `
  },
  {
    id: '20260608_001_refine_silver_extreme_volatility_discipline',
    name: 'Refine silver extreme volatility discipline rules',
    sql: `
      UPDATE market_assist_rules
      SET action_hint = '买入权限关闭，卖出纪律打开；只处理已有仓位，不新增仓位。',
          note = '极端高波动不是预测区，是纪律区。先按子纪律处理：买入锁定、卖出梯子、飞刀防守、恢复评估。暴涨时处理利润和波段仓，暴跌后禁止接飞刀，等高波动解除和结构修复后再评估买入。',
          updated_at = CURRENT_TIMESTAMP
      WHERE asset_symbol = 'SGE_AGTD'
        AND rule_group = 'silver_swing_plan'
        AND rule_key = 'extreme_volatility';

      INSERT INTO market_assist_rules
        (asset_symbol, asset_label, rule_group, group_label, rule_key, rule_name, rule_type, priority, threshold_json, action_hint, display_order, status, note, evidence_window, source_note)
      VALUES
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'extreme_buy_lock',
          '极端期买入锁定',
          'discipline',
          'high',
          '{"logic":"discipline_only","applies_when":["extreme_volatility"],"buy_permission":"closed","allowed_actions":["review_existing_position","sell_plan","cash_protection"],"blocked_actions":["new_buy","average_down","chase_rise"],"reopen_requires":["extreme_volatility_cleared","no_falling_knife","structure_repaired","physical_premium_normalized"]}',
          '不新开仓，不补仓，不追涨；只复核已有仓位、现金和卖出计划。',
          11,
          'active',
          '极端高波动里最容易把“机会”看成“必须上车”。纪律上先关买入权限，避免连续暴涨追进去，也避免暴跌后接飞刀。',
          '2011、2020、2026 极端高波动样本',
          '由用户口径“极端高波动时买入权限关闭，卖出纪律打开”细化'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'extreme_sell_ladder',
          '极端期卖出梯子',
          'discipline',
          'high',
          '{"logic":"discipline_only","applies_when":["extreme_volatility","fast_rise","overheat_rise"],"sell_priority":["swing_position","profit_position","core_position_if_continuous_overheat"],"execution":["split_batches","lock_profit_first","avoid_top_guessing"],"core_position_exception":"continuous_overheat_can_sell_core_too"}',
          '大涨先卖波段仓，连续过热时底仓也可以按计划参与出货。',
          12,
          'active',
          '极端拉升时不要猜最高点。先落袋，再谈卖飞。若叠加实物端加价抢收、全网讨论、LOF/周边过热，卖出纪律优先级继续提高。',
          '2020八月拉升、2026一月拉升样本',
          '结合用户口径：暴涨要出货，底仓在连续暴涨机会里也能出'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'extreme_crash_guard',
          '极端期飞刀防守',
          'discipline',
          'high',
          '{"logic":"discipline_only","applies_when":["extreme_volatility","fast_drop","falling_knife"],"buy_permission":"closed","wait_for":["no_new_low","fast_drop_cleared","physical_bid_recovered","premium_spread_normalized"],"blocked_actions":["catch_falling_knife","dense_average_down","use_core_cash_to_rescue"]}',
          '暴跌不接飞刀，不密集补仓；等止跌结构和实物收货恢复。',
          13,
          'active',
          '暴跌不是便宜提醒。尤其极端高波动里，第一段暴跌后可能还有第二段、第三段，商家补跌和情绪退潮也会滞后。',
          '2020疫情杀跌、2026二月和三月暴跌样本',
          '结合用户口径：暴跌不接飞刀，阴跌不抄底'
        ),
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'extreme_reentry_check',
          '极端后恢复评估',
          'discipline',
          'medium',
          '{"logic":"discipline_only","applies_after":["extreme_volatility"],"reentry_requires":["extreme_volatility_false","falling_knife_false","fast_drop_false","high_volatility_cooling","sideways_or_healthy_pullback","physical_market_can_buy_without_rush"],"position_action":"small_batch_only_after_recheck"}',
          '极端解除后也不立刻大买，只能小批次重新评估。',
          14,
          'active',
          '极端高波动结束不等于安全。要先看高波动是否冷却、飞刀是否解除、是否横住或回踩不破，以及实物端是否从抢购/补跌/没人要恢复到正常成交。',
          '2011反抽后继续阴跌、2020疫情修复、2026高波动冷却样本',
          '用于把极端状态之后的重新评估和仓位分层衔接起来'
        )
      ON CONFLICT(asset_symbol, rule_group, rule_key) DO UPDATE SET
        rule_name = excluded.rule_name,
        rule_type = excluded.rule_type,
        priority = excluded.priority,
        threshold_json = excluded.threshold_json,
        action_hint = excluded.action_hint,
        display_order = excluded.display_order,
        status = excluded.status,
        note = excluded.note,
        evidence_window = excluded.evidence_window,
        source_note = excluded.source_note,
        updated_at = CURRENT_TIMESTAMP;
    `
  },
  {
    id: '20260608_002_add_silver_slow_rise_rule',
    name: 'Add silver slow rise rule for swing planning',
    sql: `
      INSERT INTO market_assist_rules
        (asset_symbol, asset_label, rule_group, group_label, rule_key, rule_name, rule_type, priority, threshold_json, action_hint, display_order, status, note, evidence_window, source_note)
      VALUES
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银波段计划口径',
          'slow_rise',
          '慢涨',
          'threshold',
          'medium',
          '{"logic":"all","return_10d_gte_percent":4,"return_20d_gte_percent":8,"return_20d_lte_percent":30,"up_days_10d_gte":5,"max_single_day_rise_lt_percent":6,"excluded_states":["extreme_volatility","fast_rise","overheat_rise","fast_drop","falling_knife"]}',
          '慢涨不出，不追涨；有仓按计划持有观察，卖点提前挂好。',
          35,
          'active',
          '慢涨不是暴涨，也不是横盘。它更适合执行“慢涨不出”：有仓别急着一把卖飞，但也不因为涨得舒服就追高加仓。',
          '2025-12 白银温和上行段、2026-04 反弹段',
          '由 SGE_AGTD 历史数据和用户口径“慢涨不出”补充'
        )
      ON CONFLICT(asset_symbol, rule_group, rule_key) DO UPDATE SET
        rule_name = excluded.rule_name,
        rule_type = excluded.rule_type,
        priority = excluded.priority,
        threshold_json = excluded.threshold_json,
        action_hint = excluded.action_hint,
        display_order = excluded.display_order,
        status = excluded.status,
        note = excluded.note,
        evidence_window = excluded.evidence_window,
        source_note = excluded.source_note,
        updated_at = CURRENT_TIMESTAMP;
    `
  },
  {
    id: '20260608_003_refine_silver_healthy_pullback_rule',
    name: 'Refine silver healthy pullback rule for dynamic state line',
    sql: `
      UPDATE market_assist_rules
      SET threshold_json = '{"logic":"all","drawdown_from_recent_high_between_percent":[5,12],"close_vs_ma20_gte_percent":-2,"close_vs_ma60_gte_percent":-1,"recovery_from_5d_low_gte_percent":2.5,"excluded_states":["extreme_volatility","fast_drop","falling_knife"]}',
          action_hint = '才算健康回踩；暴跌和极端高波动下不适用。',
          note = '回踩不破必须同时满足：从近20日高点有适度回撤、没有有效跌破 MA20/MA60、且从近5日低点有修复。它不是跌了一截就抄底。',
          updated_at = CURRENT_TIMESTAMP
      WHERE asset_symbol = 'SGE_AGTD'
        AND rule_group = 'silver_swing_plan'
        AND rule_key = 'healthy_pullback';
    `
  },
  {
    id: '20260608_004_add_gold_background_anchor_rules',
    name: 'Add gold background anchor rules for precious metal market page',
    sql: `
      INSERT INTO market_assist_rules
        (asset_symbol, asset_label, rule_group, group_label, rule_key, rule_name, rule_type, priority, threshold_json, action_hint, display_order, status, note, evidence_window, source_note)
      VALUES
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'extreme_volatility',
          '极端高波动',
          'state_gate',
          'high',
          '{"window_intervals":20,"close_points":21,"score_gte":3,"logic":"hit_at_least_3_of_4","conditions":[{"metric":"avg_abs_daily_return","gte_percent":1.6},{"metric":"daily_return_std","gte_percent":2.2},{"metric":"high_low_range_20_intervals","gte_percent":18},{"metric":"days_abs_return_gte_4pct","gte_days":2}]}',
          '只作贵金属天气预报；白银和纪念币风控提高纪律权重。',
          10,
          'active',
          '黄金单价高，生意侧不直接做执行，只判断宏观和贵金属背景是否进入极端天气。',
          'XAUUSD 近多年高波动样本，服务黄金背景锚',
          '由 XAUUSD 历史价格按背景锚点口径配置，阈值低于白银执行版敏感度'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'high_volatility',
          '高波动',
          'state_gate',
          'high',
          '{"window_intervals":20,"close_points":21,"score_gte":3,"logic":"hit_at_least_3_of_4","conditions":[{"metric":"avg_abs_daily_return","gte_percent":1},{"metric":"daily_return_std","gte_percent":1.4},{"metric":"high_low_range_20_intervals","gte_percent":10},{"metric":"days_abs_return_gte_4pct","gte_days":1}],"excluded_states":["extreme_volatility"]}',
          '宏观扰动未冷却，只提高背景风控敏感度。',
          15,
          'active',
          '高波动不是买卖信号，只说明黄金背景不安静，白银和纪念币计划不要忽略宏观扰动。',
          'XAUUSD 高波动和事件扰动样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'fast_rise',
          '暴涨',
          'threshold',
          'medium',
          '{"logic":"any","daily_return_gte_percent":3.5,"return_3d_gte_percent":6,"return_5d_gte_percent":8}',
          '黄金情绪偏热，白银/纪念币同步过热时防回吐。',
          20,
          'active',
          '黄金暴涨只作为贵金属情绪升温提醒，不触发生意侧黄金买入。',
          'XAUUSD 短线加速样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'overheat_rise',
          '连续暴涨/过热',
          'threshold',
          'medium',
          '{"logic":"any","return_5d_gte_percent":10,"return_20d_gte_percent":18}',
          '贵金属情绪过热，只提醒防追高和防利润回吐。',
          30,
          'active',
          '黄金连续过热时更像环境警报，尤其用来提醒白银和纪念币别把情绪高点当常态。',
          'XAUUSD 连续拉升样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'slow_rise',
          '慢涨',
          'threshold',
          'medium',
          '{"logic":"all","return_10d_gte_percent":2.5,"return_20d_gte_percent":5,"return_20d_lte_percent":18,"up_days_10d_gte":5,"max_single_day_rise_lt_percent":3.5,"excluded_states":["extreme_volatility","fast_rise","overheat_rise","fast_drop","falling_knife"]}',
          '黄金背景偏暖，可作为白银和纪念币大方向加分项。',
          35,
          'active',
          '慢涨说明贵金属背景温和偏强，但仍不是黄金实体买入建议。',
          'XAUUSD 慢涨样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'fast_drop',
          '暴跌',
          'threshold',
          'medium',
          '{"logic":"any","daily_return_lte_percent":-3.5,"return_3d_lte_percent":-6,"return_5d_lte_percent":-8}',
          '黄金背景转冷，不直接抄底，观察白银是否同步走坏。',
          40,
          'active',
          '黄金暴跌说明贵金属背景受冲击，生意侧用于降温，不用于接飞刀。',
          'XAUUSD 快速下杀样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'falling_knife',
          '极端暴跌/飞刀',
          'threshold',
          'high',
          '{"logic":"any","daily_return_lte_percent":-5.5,"return_3d_lte_percent":-10,"return_5d_lte_percent":-14}',
          '黄金飞刀只作风险提示，白银和纪念币计划优先防守。',
          50,
          'active',
          '极端暴跌不是便宜提醒，是贵金属背景风险暴露。',
          'XAUUSD 极端下杀样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'slow_decline',
          '阴跌',
          'threshold',
          'medium',
          '{"logic":"all","return_10d_lte_percent":-3.5,"down_days_10d_gte":6,"max_single_day_drop_gt_percent":-4}',
          '黄金背景偏冷，观察白银和纪念币是否同步承压。',
          60,
          'active',
          '黄金阴跌用于提示贵金属背景慢慢降温，不是单独动作信号。',
          'XAUUSD 阴跌样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'sideways',
          '横盘',
          'threshold',
          'low',
          '{"logic":"all","abs_return_10d_lte_percent":1.8,"range_10d_lte_percent":5}',
          '黄金背景安静，继续看白银和纪念币自身结构。',
          70,
          'active',
          '黄金横盘说明大方向暂时没给强提示。',
          'XAUUSD 横盘样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'medium_sideways',
          '中期横盘',
          'threshold',
          'low',
          '{"logic":"all","abs_return_20d_lte_percent":3,"range_20d_lte_percent":8}',
          '中期背景安静，只作参考。',
          80,
          'active',
          '中期横盘用于识别黄金背景没有明显方向的阶段。',
          'XAUUSD 中期横盘样本',
          '黄金背景锚点口径'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'healthy_pullback',
          '回踩不破',
          'structure',
          'low',
          '{"logic":"all","drawdown_from_recent_high_between_percent":[3,8],"close_vs_ma20_gte_percent":-1.5,"close_vs_ma60_gte_percent":-1,"recovery_from_5d_low_gte_percent":1.5,"excluded_states":["extreme_volatility","fast_drop","falling_knife"]}',
          '黄金背景健康回踩，只作贵金属趋势参考。',
          90,
          'active',
          '黄金回踩不破只表示背景没有明显走坏，不直接给黄金实体动作。',
          'XAUUSD 回踩修复样本',
          '黄金背景锚点口径'
        )
      ON CONFLICT(asset_symbol, rule_group, rule_key) DO UPDATE SET
        rule_name = excluded.rule_name,
        rule_type = excluded.rule_type,
        priority = excluded.priority,
        threshold_json = excluded.threshold_json,
        action_hint = excluded.action_hint,
        display_order = excluded.display_order,
        status = excluded.status,
        note = excluded.note,
        evidence_window = excluded.evidence_window,
        source_note = excluded.source_note,
        updated_at = CURRENT_TIMESTAMP;
    `
  },
  {
    id: '20260608_005_add_silver_ma250_stretch_rule',
    name: 'Add silver MA250 stretch discipline rule',
    sql: `
      INSERT INTO market_assist_rules
        (asset_symbol, asset_label, rule_group, group_label, rule_key, rule_name, rule_type, priority, threshold_json, action_hint, display_order, status, note, evidence_window, source_note)
      VALUES
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银实物波段计划口径',
          'ma250_stretch',
          '远离年线/趋势拉伸',
          'structure',
          'high',
          '{"logic":"tiered","block_wave_buy_vs_ma250_gte_percent":35,"sell_ladder_vs_ma250_gte_percent":45,"sell_ladder_vs_ma20_gte_percent":8,"force_sell_vs_ma250_gte_percent":60}',
          '距年线过远时不再新增波段仓；45%+且短线偏热时开始挂梯子卖，60%+至少卖一笔波段。',
          32,
          'active',
          '这条不是猜顶，而是防止慢涨后离年线过远还继续打满。用于约束 2025-12 这种没有触发暴涨、但价格已经大幅跑赢年线的阶段。',
          'SGE_AGTD 2025-12 拉伸样本与 2026 极端波动前置阶段',
          '由白银实物波段模拟校准：35% 降低买入权限，45%+MA20偏热开始卖梯子，60% 强制至少处理一笔波段仓'
        )
      ON CONFLICT(asset_symbol, rule_group, rule_key) DO UPDATE SET
        rule_name = excluded.rule_name,
        rule_type = excluded.rule_type,
        priority = excluded.priority,
        threshold_json = excluded.threshold_json,
        action_hint = excluded.action_hint,
        display_order = excluded.display_order,
        status = excluded.status,
        note = excluded.note,
        evidence_window = excluded.evidence_window,
        source_note = excluded.source_note,
        updated_at = CURRENT_TIMESTAMP;
    `
  },
  {
    id: '20260609_001_create_market_assist_rule_versions',
    name: 'Create market assist rule version records',
    sql: `
      CREATE TABLE IF NOT EXISTS market_assist_rule_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asset_symbol TEXT NOT NULL,
        asset_label TEXT NOT NULL,
        rule_group TEXT NOT NULL,
        group_label TEXT NOT NULL,
        version_key TEXT NOT NULL,
        version_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        effective_date TEXT,
        change_reason TEXT,
        threshold_summary TEXT,
        sample_window TEXT,
        regression_command TEXT,
        regression_summary TEXT,
        snapshot_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(asset_symbol, rule_group, version_key)
      );

      CREATE INDEX IF NOT EXISTS idx_market_assist_rule_versions_scope
        ON market_assist_rule_versions(asset_symbol, rule_group, status, effective_date DESC, id DESC);

      INSERT INTO market_assist_rule_versions
        (asset_symbol, asset_label, rule_group, group_label, version_key, version_name, status, effective_date, change_reason, threshold_summary, sample_window, regression_command, regression_summary, snapshot_json)
      VALUES
        (
          'SGE_AGTD',
          '白银延期',
          'silver_swing_plan',
          '白银实物波段计划口径',
          'silver-swing-v1.3',
          '白银实物波段纪律 v1.3',
          'active',
          '2026-06-09',
          '锁定 2011、2020、2026 固定样本；细化高波动解除、MA250 拉伸、慢涨/阴跌/飞刀纪律。',
          '极端高波动按近20交易日 4 条口径 3 条命中识别；高波动按 4 条口径 3 条命中识别；飞刀/暴跌/阴跌/横盘/回踩不破/慢涨独立判断；MA250 拉伸约束波段仓新增和梯子卖出。',
          'SGE_AGTD 2006-10-30 ~ 当前最新；固定样本覆盖 2011、2020、2025-2026，并锁住 4 轮极端高波动簇。',
          'npm run test:precious-metal-assist',
          '白银 13 个固定样本 + 极端高波动簇；黄金 11 个背景锚样本；改阈值后必须先跑回归。',
          '{"evaluator_version":"silver-swing-v1.3","asset_role":"白银实物波段执行锚","hard_disciplines":["极端高波动时买入权限关闭，卖出纪律打开","暴跌/飞刀不接，阴跌不抄底","MA250 过度拉伸时不打满波段仓"],"core_thresholds":{"extreme_volatility":"近20交易日均绝对波动>=3%、波动标准差>=4.5%、区间振幅>=35%、大波动天数>=6，4中3命中","high_volatility":"近20交易日均绝对波动>=2%、波动标准差>=3%、区间振幅>=20%、大波动天数>=3，4中3命中","ma250_stretch":"距年线>=35%限制新增波段仓，>=45%且短线偏热开始梯子卖，>=60%至少处理一笔波段仓"},"regression_command":"npm run test:precious-metal-assist"}'
        ),
        (
          'XAUUSD',
          '黄金现货',
          'precious_metal_plan',
          '黄金背景锚点口径',
          'gold-anchor-v1.0',
          '黄金背景锚点 v1.0',
          'active',
          '2026-06-09',
          '黄金只做贵金属天气预报，不给生意侧黄金实体买卖结论；用于辅助白银和纪念币背景判断。',
          '黄金阈值比白银更敏感：极端高波动、高波动、暴涨、暴跌、阴跌、横盘、慢涨和回踩不破只作为背景状态。',
          'XAUUSD 1979-12-26 ~ 当前最新；固定样本覆盖 2011、2020、2025-2026。',
          'npm run test:precious-metal-assist',
          '黄金 11 个背景锚样本；只锁背景状态，不生成黄金实体执行动作。',
          '{"evaluator_version":"gold-anchor-v1.0","asset_role":"贵金属天气预报背景锚","hard_disciplines":["黄金不直接授予白银买入权限","黄金飞刀/暴跌只提高防守权重","黄金慢涨只作为贵金属背景加分"],"core_thresholds":{"extreme_volatility":"近20交易日 4 条口径 3 条命中，阈值低于白银执行版","fast_rise":"单日>=3.5%、3日>=6%、5日>=8% 任一命中","falling_knife":"单日<=-5.5%、3日<=-10%、5日<=-14% 任一命中"},"regression_command":"npm run test:precious-metal-assist"}'
        )
      ON CONFLICT(asset_symbol, rule_group, version_key) DO UPDATE SET
        version_name = excluded.version_name,
        status = excluded.status,
        effective_date = excluded.effective_date,
        change_reason = excluded.change_reason,
        threshold_summary = excluded.threshold_summary,
        sample_window = excluded.sample_window,
        regression_command = excluded.regression_command,
        regression_summary = excluded.regression_summary,
        snapshot_json = excluded.snapshot_json,
        updated_at = CURRENT_TIMESTAMP;
    `
  },
  {
    id: '20260609_002_create_market_physical_observations',
    name: 'Create lightweight physical market observations',
    sql: `
      CREATE TABLE IF NOT EXISTS market_physical_observations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asset_symbol TEXT NOT NULL,
        asset_label TEXT NOT NULL,
        observation_date TEXT NOT NULL,
        reference_close REAL,
        merchant_sell_price REAL,
        merchant_sell_premium REAL,
        buyback_price REAL,
        buyback_premium REAL,
        supply_status TEXT NOT NULL DEFAULT 'unknown',
        transaction_heat TEXT NOT NULL DEFAULT 'unknown',
        social_heat TEXT NOT NULL DEFAULT 'unknown',
        reliability TEXT NOT NULL DEFAULT 'manual_limited',
        source_note TEXT,
        note TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_market_physical_observations_symbol_date
        ON market_physical_observations(asset_symbol, observation_date DESC, id DESC);
    `
  },
  {
    id: '20260609_003_narrow_gold_anchor_wording',
    name: 'Narrow gold anchor wording to background-only usage',
    sql: `
      UPDATE market_assist_rules
      SET action_hint = CASE rule_key
            WHEN 'extreme_volatility' THEN '只作贵金属天气预报；白银和纪念币风控提高纪律权重，但不单独触发买卖。'
            WHEN 'high_volatility' THEN '宏观扰动未冷却，只提高背景风控敏感度，不生成执行动作。'
            WHEN 'fast_rise' THEN '黄金情绪偏热；白银/纪念币同步过热时只提高防回吐权重。'
            WHEN 'overheat_rise' THEN '贵金属情绪过热，只提醒防追高和防利润回吐，不单独触发出货。'
            WHEN 'slow_rise' THEN '黄金背景偏暖，只作为白银和纪念币大方向加分项。'
            WHEN 'fast_drop' THEN '黄金背景转冷，只提示风险，不直接抄底。'
            WHEN 'falling_knife' THEN '黄金飞刀只作风险提示，白银和纪念币计划优先防守。'
            WHEN 'slow_decline' THEN '黄金背景偏冷，观察白银和纪念币是否同步承压。'
            WHEN 'sideways' THEN '黄金背景安静，继续看白银和纪念币自身结构。'
            WHEN 'medium_sideways' THEN '中期背景安静，只作参考。'
            WHEN 'healthy_pullback' THEN '黄金背景健康回踩，只作贵金属趋势参考。'
            ELSE action_hint
          END,
          note = CASE rule_key
            WHEN 'extreme_volatility' THEN '黄金单价高，生意侧不直接做执行，只判断宏观和贵金属背景是否进入极端天气。'
            WHEN 'fast_rise' THEN '黄金暴涨只作为贵金属情绪升温提醒，不触发生意侧黄金买入，也不单独触发白银/纪念币卖出。'
            WHEN 'overheat_rise' THEN '黄金连续过热更像环境警报，用来提醒白银和纪念币别把情绪高点当常态。'
            WHEN 'slow_rise' THEN '慢涨说明贵金属背景温和偏强，但仍不是黄金实体买入建议。'
            WHEN 'fast_drop' THEN '黄金暴跌说明贵金属背景受冲击，生意侧用于降温，不用于接飞刀。'
            ELSE note
          END,
          updated_at = CURRENT_TIMESTAMP
      WHERE asset_symbol = 'XAUUSD'
        AND rule_group = 'precious_metal_plan';

      UPDATE market_assist_rule_versions
      SET change_reason = '黄金只做贵金属天气预报，不给生意侧黄金实体买卖结论；也不单独授予白银或纪念币买卖权限。',
          threshold_summary = '阈值不变；极端高波动、高波动、暴涨、暴跌、阴跌、横盘、慢涨和回踩不破只作为背景状态。',
          updated_at = CURRENT_TIMESTAMP
      WHERE asset_symbol = 'XAUUSD'
        AND rule_group = 'precious_metal_plan'
        AND version_key = 'gold-anchor-v1.0';
    `
  },
  {
    id: '20260613_001_create_dashboard_action_statuses',
    name: 'Create dashboard action queue handled ignored statuses',
    sql: `
      CREATE TABLE IF NOT EXISTS dashboard_action_statuses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workspace TEXT NOT NULL DEFAULT 'business',
        action_key TEXT NOT NULL,
        action_title TEXT NOT NULL DEFAULT '',
        action_source TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK(status IN ('handled', 'ignored')),
        note TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(workspace, action_key)
      );

      CREATE INDEX IF NOT EXISTS idx_dashboard_action_statuses_scope
        ON dashboard_action_statuses(workspace, status, updated_at DESC);
    `
  },
  {
    id: '20260627_001_switch_commodity_metals_to_jijinhao',
    name: 'Switch commodity metals task to Jijinhao recycle source',
    run: async (db: any) => {
      if (await migrationTableExists(db, 'task_center_tasks')) {
        const task = await dbGet<any>(
          db,
          `SELECT id, config_json
           FROM task_center_tasks
           WHERE task_key = ?`,
          ['commodity_metals_price_update']
        );

        if (task) {
          let config: Record<string, any> = {};
          try {
            config = JSON.parse(String(task.config_json || '{}'));
          } catch {
            config = {};
          }

          config.targets = Array.isArray(config.targets) && config.targets.length > 0
            ? config.targets
            : ['黄金9999', '白银'];
          config.source = 'jijinhao';
          config.history_days = Number.isFinite(Number(config.history_days ?? config.historyDays))
            ? Number(config.history_days ?? config.historyDays)
            : 30;
          delete config.historyDays;

          await dbRun(
            db,
            `UPDATE task_center_tasks
             SET config_json = ?,
                 last_message = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              JSON.stringify(config),
              '每天抓取金投网贵金属回收黄金/白银价格，并写入商品价格工作台；黄金按整数，白银保留两位小数',
              task.id
            ]
          );
        }
      }

      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      const rows = [
        {
          source_key: 'jijinhao_recycle_metals',
          source_name: '金投网贵金属回收',
          external_key: 'JO_321453',
          external_name: '黄金回收价格',
          category_name: '贵金属',
          object_name: '黄金',
          external_meta_json: { code: 'JO_321453', digits: 0 }
        },
        {
          source_key: 'jijinhao_recycle_metals',
          source_name: '金投网贵金属回收',
          external_key: 'JO_321465',
          external_name: '足银回收价格',
          category_name: '贵金属',
          object_name: '白银',
          external_meta_json: { code: 'JO_321465', digits: 2 }
        }
      ];

      for (const row of rows) {
        const category = await dbGet<any>(
          db,
          "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
          [row.category_name]
        );
        const object = category
          ? await dbGet<any>(
            db,
            "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
            [category.id, row.object_name]
          )
          : null;
        const status = category && object ? 'enabled' : 'unmapped';

        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, '', ?, ?)`,
          [
            row.source_key,
            row.source_name,
            row.external_key,
            row.external_name,
            JSON.stringify(row.external_meta_json),
            category?.id || null,
            object?.id || null,
            category?.name || row.category_name,
            object?.name || row.object_name,
            status,
            status === 'enabled'
              ? '主用源；金投网贵金属回收历史接口'
              : '初始化时未找到对应主数据，请在数据源映射页面确认'
          ]
        );

        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = 0,
               category_name = ?,
               object_name = ?,
               variant_name = '',
               status = ?,
               note = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ?
             AND external_key = ?`,
          [
            row.source_name,
            row.external_name,
            JSON.stringify(row.external_meta_json),
            category?.id || null,
            object?.id || null,
            category?.name || row.category_name,
            object?.name || row.object_name,
            status,
            status === 'enabled'
              ? '主用源；金投网贵金属回收历史接口'
              : '初始化时未找到对应主数据，请在数据源映射页面确认',
            row.source_key,
            row.external_key
          ]
        );
      }
    }
  },
  {
    id: '20260627_002_add_lucky_number_rating_fields',
    name: 'Add lucky number rating fields',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'lucky_number_records', 'rating_type', "TEXT NOT NULL DEFAULT ''");
      await ensureMigrationColumn(db, 'lucky_number_records', 'rating_score', "TEXT NOT NULL DEFAULT ''");
    }
  },
  {
    id: '20260627_003_add_lucky_number_sold_status',
    name: 'Add lucky number sold status',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'lucky_number_records', 'is_sold', 'INTEGER NOT NULL DEFAULT 0');
      await ensureMigrationColumn(db, 'lucky_number_records', 'sold_at', 'TEXT');
    }
  },
  {
    id: '20260627_004_clear_lucky_number_default_rating_type',
    name: 'Clear lucky number default rating type',
    run: async (db: any) => {
      await db.run(
        `UPDATE lucky_number_records
         SET rating_type = '', updated_at = CURRENT_TIMESTAMP
         WHERE rating_type = '普通'`
      );
    }
  },
  {
    id: '20260629_001_normalize_auto_price_record_sources',
    name: 'Normalize automatic price record sources',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'price_records'))) return;
      await dbRun(
        db,
        `UPDATE price_records
         SET source = ?, updated_at = CURRENT_TIMESTAMP
         WHERE category = ?
           AND source = ?`,
        ['德璜小程序档口报价', '苹果手机', '档口报价']
      );
      await dbRun(
        db,
        `UPDATE price_records
         SET source = ?, updated_at = CURRENT_TIMESTAMP
         WHERE category = ?
           AND source = ?`,
        ['东旭游戏机档口', '游戏机', '档口报价']
      );
      await dbRun(
        db,
        `UPDATE price_records
         SET source = ?, updated_at = CURRENT_TIMESTAMP
         WHERE category = ?
           AND source = ?`,
        ['千岛泡泡玛特', '泡泡玛特', '千岛']
      );
    }
  },
  {
    id: '20260629_002_seed_ai_storage_cost_transmission_records',
    name: 'Seed AI storage cost transmission cognition records',
    run: async (db: any) => {
      if (await migrationTableExists(db, 'event_records')) {
        const eventTitle = 'AI需求推动存储价格上涨并向整机传导';
        const existingEvent = await dbGet<any>(
          db,
          'SELECT id FROM event_records WHERE title = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1',
          [eventTitle]
        );
        if (!existingEvent) {
          await dbRun(
            db,
            `INSERT INTO event_records
               (title, track, event_date, event_type, description, related_object, impact, source, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              eventTitle,
              '电子产品',
              '2026-06-29',
              '宏观/产业事件',
              'AI算力需求持续增加，带动内存、硬盘、固态等上游资源紧张或涨价；价格先反映在单根内存条、SSD等零部件，再逐渐传导到笔记本、手机、游戏机等整机成本和二级价格。',
              '内存、硬盘、SSD、笔记本、手机、游戏机',
              '这是产业链成本传导事件，不是单品价格信号。它提示电子产品不能只按新款迭代导致旧款自然贬值来理解；关键零部件结构性涨价时，旧款、现货、高配版本可能短期获得支撑。',
              '用户观察/系统整理',
              '反证：电子产品仍受新品迭代、官方调价、平台补贴、库存释放影响。上游涨价只能作为背景证据，不能直接推出整机必涨。已有“内存条硬盘错过复盘”可作为第一阶段案例。'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'rule_experiences')) {
        const ruleTitle = '电子产品上游成本冲击不能只按迭代贬值看';
        const existingRule = await dbGet<any>(
          db,
          'SELECT id FROM rule_experiences WHERE title = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1',
          [ruleTitle]
        );
        if (!existingRule) {
          await dbRun(
            db,
            `INSERT INTO rule_experiences
               (title, type, track, source_case, core_content, summary_conclusion, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              ruleTitle,
              '产业传导/反证规则',
              '电子产品',
              '内存条硬盘错过复盘；AI需求推动存储价格上涨并向整机传导',
              '电子产品不能只按“新款出来旧款自然跌价”看。当上游关键零部件出现结构性涨价时，旧款、现货、高配版本可能短期获得价格支撑，甚至出现反常上涨。判断时要先拆链路：上游涨价是否真实、涨价是否传导到零部件现货、整机端是否缺货或成本抬升、二级回收/成交是否跟随。',
              '上游成本冲击可以作为背景证据和观察线索，但不能直接变成整机价格结论。',
              '反证必须同时记录：新品迭代、官方调价、平台补贴、渠道库存释放、需求不足，都可能抵消上游涨价。该规则服务风控和认知，不构成操作指令。'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'speculation_cycle_records')) {
        const cyclePattern = '上游成本冲击 - 零部件涨价 - 整机价格传导型';
        const existingCycle = await dbGet<any>(
          db,
          `SELECT id
           FROM speculation_cycle_records
           WHERE category_name = ?
             AND object_name = ?
             AND cycle_pattern = ?
           LIMIT 1`,
          ['电子产品', '存储/整机传导', cyclePattern]
        );
        let cycleId = existingCycle?.id;
        if (!cycleId) {
          await dbRun(
            db,
            `INSERT INTO speculation_cycle_records
               (category_name, object_name, variant_name, open_level, market_background, cycle_stage,
                cycle_pattern, rise_nature, main_participants, supply_release_type, high_level_real_demand,
                final_result, future_action_rule, summary, lesson, note, created_at, updated_at)
             VALUES (?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              '电子产品',
              '存储/整机传导',
              '不适用',
              'AI算力需求增加，存储资源和关键零部件出现涨价预期或现货涨价，电子产品二级市场可能从零部件先涨逐步传导到整机。',
              '产业传导观察期',
              cyclePattern,
              'AI需求推高上游资源成本，零部件涨价先行，整机价格可能滞后传导',
              'AI算力需求、存储厂商、渠道商、整机厂商、二级市场参与者',
              '上游资源紧张/渠道库存变化',
              '需要看真实成交和回收端是否跟随，不能只看新闻或单点报价',
              '观察中：已有内存条/硬盘先涨的错过复盘，后续需要继续观察笔记本、手机、游戏机等整机端是否真实传导。',
              '先确认传导链路，再判断单品；上游涨价不能直接推出整机必涨。电子产品仍要防新品迭代、补贴和库存释放反杀。',
              'AI需求增加后，存储类零部件先出现价格支撑或上涨，再可能向高配整机、现货整机和二级回收价格传导。这个模式可复用到“银价带动银币”“原材料带动成品”“核心零件带动整机”等场景。',
              '产业链传导要分阶段看：上游事实、零部件现货、整机端承接、二级成交四层都要确认。只有一层成立时，最多作为背景证据。',
              '第一阶段案例关联：内存条硬盘错过复盘。该记录是周期模式，不是单品买卖结论。'
            ]
          );
          const insertedCycle = await dbGet<any>(
            db,
            `SELECT id
             FROM speculation_cycle_records
             WHERE category_name = ?
               AND object_name = ?
               AND cycle_pattern = ?
             ORDER BY id DESC
             LIMIT 1`,
            ['电子产品', '存储/整机传导', cyclePattern]
          );
          cycleId = insertedCycle?.id;
        }

        if (cycleId && await migrationTableExists(db, 'speculation_cycle_events')) {
          const events = [
            {
              stage: '第一阶段：零部件先涨',
              trigger: 'AI算力需求推高存储资源预期',
              note: '内存条/硬盘/SSD 先出现涨价或价格支撑；已有“内存条硬盘错过复盘”作为第一阶段案例。'
            },
            {
              stage: '第二阶段：向整机传导观察',
              trigger: '零部件成本向整机端扩散',
              note: '观察笔记本、手机、游戏机等整机是否出现成本抬升、现货支撑或二级回收跟涨；必须防新品迭代、官方补贴、库存释放导致传导失败。'
            }
          ];

          for (const item of events) {
            const existingNode = await dbGet<any>(
              db,
              `SELECT id
               FROM speculation_cycle_events
               WHERE cycle_id = ?
                 AND stage = ?
                 AND trigger_event = ?
               LIMIT 1`,
              [cycleId, item.stage, item.trigger]
            );
            if (existingNode) continue;
            await dbRun(
              db,
              `INSERT INTO speculation_cycle_events
                 (cycle_id, record_time, stage, market_action, sentiment_level, participation_level,
                  trigger_event, risk_signal, source, note, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [
                cycleId,
                '2026-06-29',
                item.stage,
                '观察传导链路，不直接下结论',
                '观察',
                '低',
                item.trigger,
                '上游涨价不等于整机必涨，需要真实成交和库存验证',
                '用户观察/系统整理',
                item.note
              ]
            );
          }
        }
      }
    }
  },
  {
    id: '20260701_001_refine_longchao_dragon_profile',
    name: 'Refine Longchao dragon note profile',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'product_archives'))) return;

      const archive = await dbGet<any>(
        db,
        `SELECT id, raw_description, theme_design, risk_basis, experience_note, pending_questions
         FROM product_archives
         WHERE category_name = ?
           AND object_name = ?
           AND COALESCE(variant_name, '') = ?
           AND COALESCE(is_deleted, 0) = 0
         LIMIT 1`,
        ['纪念钞', '龙钞', '散张']
      );
      if (!archive) return;

      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      await dbRun(
        db,
        `UPDATE product_archives
         SET raw_description = ?,
             theme_design = ?,
             risk_basis = ?,
             experience_note = ?,
             pending_questions = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          appendOnce(
            archive.raw_description,
            '生肖纪念钞系列龙头',
            '补充：龙钞是生肖纪念钞系列龙头，第一轮定锚意义强。龙题材、颜值、设计和首发身份叠加，不能和后续蛇、马、羊等跟随品种简单等同。'
          ),
          appendOnce(
            archive.theme_design,
            '龙头属性强于后续跟随品',
            '龙头属性强于后续跟随品：后续生肖钞会提前发行并吃预期情绪，但龙钞的系列起点、题材辨识度和市场记忆更强。'
          ),
          appendOnce(
            archive.risk_basis,
            '大学生/新人集中冲入',
            '筹码风险：龙钞大量筹码在币商手里时更容易形成控盘和价格维护，也有真实承接；但大学生/新人集中冲入后，筹码会分散，且容易不计成本向市场抛货，可能快速破坏盘口和价格秩序。'
          ),
          appendOnce(
            archive.experience_note,
            '新人冲入不是强承接',
            '经验口径：新人冲入不是强承接信号，弱市里反而可能是筹码失控和无纪律抛压的前兆。龙钞可以等低位和专业信号，其它生肖钞主要作为市场温度参照。'
          ),
          appendOnce(
            archive.pending_questions,
            '币商持仓集中度',
            '待确认：币商持仓集中度、真实承接是否仍在、新人筹码是否开始分散、低价抛货是否放大。'
          ),
          archive.id
        ]
      );

      if (!(await migrationTableExists(db, 'product_archive_stages'))) return;
      const existingStage = await dbGet<any>(
        db,
        `SELECT id
         FROM product_archive_stages
         WHERE archive_id = ?
           AND stage_name = ?
           AND COALESCE(is_deleted, 0) = 0
         LIMIT 1`,
        [archive.id, '筹码集中与新人冲击']
      );
      if (existingStage) return;

      await dbRun(
        db,
        `INSERT INTO product_archive_stages
          (archive_id, stage_name, time_text, stage_type, stage_summary, action_rule,
           evidence_note, confidence, sort_order, note, is_deleted, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'rough', 2, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          archive.id,
          '筹码集中与新人冲击',
          '弱市和后续生肖钞发行阶段',
          '筹码结构 / 真实承接 / 新人抛压',
          '龙钞的龙头属性和真实承接仍然是核心优势；但当筹码从币商集中持有转向大学生/新人分散持有时，市场容易出现无纪律抛压，价格秩序会被快速打散。',
          '不要把新人热度直接当作强承接。重点观察币商是否继续护盘、真实成交是否稳定、低价抛货是否放大；其它生肖钞只做横向温度参照。',
          '来源：用户口述补充，龙钞画像/品种档案口径。'
        ]
      );
    }
  },
  {
    id: '20260703_001_seed_longchao_price_task',
    name: 'Seed Longchao price update task',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;

      const configJson = JSON.stringify({ page_size: 100, max_pages: 3 });
      await dbRun(
        db,
        `INSERT OR IGNORE INTO task_center_tasks
           (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'longchao_price_update',
          '龙钞价格更新',
          'price',
          'business',
          'longchao_price_update',
          1,
          '18:10',
          'every_day',
          34,
          configJson,
          'pending',
          '每天抓取爱藏龙钞散张、标10带4、标10不带4价格，并写入商品价格工作台'
        ]
      );
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET name = ?,
             task_type = ?,
             domain = ?,
             workspace = ?,
             enabled = 1,
             schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN ? ELSE schedule_time END,
             schedule_days = ?,
             priority = ?,
             config_json = CASE
               WHEN config_json IS NULL OR config_json = '{}' OR config_json = '' THEN ?
               ELSE config_json
             END,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '龙钞价格更新',
          'longchao_price_update',
          'price',
          'business',
          '18:10',
          'every_day',
          34,
          configJson,
          '每天抓取爱藏龙钞散张、标10带4、标10不带4价格，并写入商品价格工作台',
          'longchao_price_update'
        ]
      );
    }
  },
  {
    id: '20260704_001_add_longchao_summer_lull_profile',
    name: 'Add Longchao summer lull profile note',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'category_profiles'))) return;

      const profile = await dbGet<any>(
        db,
        `SELECT id, experience_notes, decision_notes, extra_json
         FROM category_profiles
         WHERE category_name = ?
           AND COALESCE(is_deleted, 0) = 0
         ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
         LIMIT 1`,
        ['纪念钞']
      );
      if (!profile) return;

      const appendOnce = (current: string | null | undefined, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return text ? `${text}\n\n${addition}` : addition;
      };

      let extra: Record<string, any> = {};
      try {
        extra = profile.extra_json ? JSON.parse(profile.extra_json) : {};
      } catch {
        extra = {};
      }

      const uncertainFactors = Array.isArray(extra.uncertain_factors) ? extra.uncertain_factors : [];
      extra.uncertain_factors = Array.from(
        new Set([
          ...uncertainFactors.filter((item: any) => item !== 'summer_lull_possible_needs_validation'),
          'summer_lull_may_to_early_sep'
        ])
      );
      extra.seasonality = {
        ...(extra.seasonality || {}),
        summer_lull: {
          label: '歇夏期',
          months: [5, 6, 7, 8],
          extension: '9月初',
          time_text: '5月、6月、7月、8月到9月初',
          caliber: '用户经验口径，先作为龙钞画像季节性观察，不直接生成操作结论',
          note: '这几个月份是歇夏期，市场活跃度和承接可能阶段性变弱；执行前仍看实际盘口、币商信号和价格弹性。'
        }
      };

      const experienceNotes = appendOnce(
        profile.experience_notes,
        '歇夏期',
        '季节性补充：龙钞存在歇夏期，5月、6月、7月、8月到9月初属于歇夏观察窗口；这属于用户经验口径，主要用于解释阶段性活跃度和承接变弱，不直接替代价格、币商信号和真实盘口。'
      );
      const decisionNotes = appendOnce(
        profile.decision_notes,
        '歇夏窗口',
        '计划辅助口径：歇夏窗口内更重视价格是否压出安全边际、币商是否护盘、真实成交是否恢复；不单独用季节性判断替代龙钞主线。'
      );

      await dbRun(
        db,
        `UPDATE category_profiles
         SET experience_notes = ?,
             decision_notes = ?,
             extra_json = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [experienceNotes, decisionNotes, JSON.stringify(extra), profile.id]
      );
    }
  },
  {
    id: '20260705_001_set_longyinbi_2026_xintai_start_date',
    name: 'Set Longyinbi 2026 Xintai source mapping start date',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      const row = await dbGet<any>(
        db,
        `SELECT id, external_meta_json, note
         FROM source_mappings
         WHERE source_key = ?
           AND category_name = ?
           AND object_name = ?
           AND variant_name = ?
         ORDER BY id DESC
         LIMIT 1`,
        ['airmb_longyinbi_presale', '纪念币', '龙银币', '2026年信泰评级']
      );
      if (!row) return;

      let meta: Record<string, any> = {};
      try {
        meta = row.external_meta_json ? JSON.parse(row.external_meta_json) : {};
      } catch {
        meta = {};
      }
      meta.start_date = '2026-07-05';
      meta.start_date_reason = '2026 信泰评级旧历史来源不准，从 2026-07-05 起自动采集；旧历史由用户手工补';

      const noteText = String(row.note || '').trim();
      const noteAddition = '自动采集从 2026-07-05 开始；此前历史由用户手工补。';
      const nextNote = noteText.includes('2026-07-05')
        ? noteText
        : noteText
          ? `${noteText}\n${noteAddition}`
          : noteAddition;

      await dbRun(
        db,
        `UPDATE source_mappings
         SET external_meta_json = ?,
             note = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [JSON.stringify(meta), nextNote, row.id]
      );

      if (await migrationTableExists(db, 'task_center_tasks')) {
        const task = await dbGet<any>(
          db,
          "SELECT id, config_json FROM task_center_tasks WHERE task_key = ?",
          ['longyinbi_price_update']
        );
        if (task) {
          let config: Record<string, any> = {};
          try {
            config = task.config_json ? JSON.parse(task.config_json) : {};
          } catch {
            config = {};
          }
          config.target_offsets = {
            ...(config.target_offsets || {}),
            '2025年信泰评级': 100,
            '2026年信泰评级': -70
          };
          config.target_start_dates = {
            ...(config.target_start_dates || {}),
            '2026年信泰评级': '2026-07-05'
          };
          await dbRun(
            db,
            `UPDATE task_center_tasks
             SET config_json = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [JSON.stringify(config), task.id]
          );
        }
      }
    }
  },
  {
    id: '20260709_001_extend_opinion_cognition_profiles',
    name: 'Extend opinion cognition sample fields',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'opinion_records', 'judgment_basis', 'TEXT');
      await ensureMigrationColumn(db, 'opinion_records', 'validation_note', 'TEXT');

      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS opinion_person_profiles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          person_name TEXT NOT NULL UNIQUE,
          profile_intro TEXT,
          credibility_rating INTEGER NOT NULL DEFAULT 0 CHECK (credibility_rating >= 0 AND credibility_rating <= 5),
          display_order INTEGER,
          skill_tags TEXT,
          weak_tags TEXT,
          credibility_basis TEXT,
          ability_scores TEXT,
          behavior_strengths TEXT,
          behavior_biases TEXT,
          error_handling TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'display_order', 'INTEGER');
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'skill_tags', 'TEXT');
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'weak_tags', 'TEXT');
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'credibility_basis', 'TEXT');
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'ability_scores', 'TEXT');
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'behavior_strengths', 'TEXT');
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'behavior_biases', 'TEXT');
      await ensureMigrationColumn(db, 'opinion_person_profiles', 'error_handling', 'TEXT');
      await dbExec(db, 'CREATE INDEX IF NOT EXISTS idx_opinion_person_profiles_order ON opinion_person_profiles(display_order, person_name)');
    }
  },
  {
    id: '20260709_002_extend_workspace_tags_for_master_data',
    name: 'Extend workspace tags for category object variant tagging',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'workspace_tags', 'tag_group', "TEXT NOT NULL DEFAULT '交易'");
      await ensureMigrationColumn(db, 'workspace_tags', 'color', "TEXT NOT NULL DEFAULT 'indigo'");
      await ensureMigrationColumn(db, 'workspace_tags', 'description', "TEXT NOT NULL DEFAULT ''");
      await ensureMigrationColumn(db, 'workspace_tags', 'applicable_scopes', "TEXT NOT NULL DEFAULT '[\"category\",\"object\",\"variant\"]'");
      await ensureMigrationColumn(db, 'workspace_tags', 'status', "TEXT NOT NULL DEFAULT 'active'");
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS entity_tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          workspace TEXT NOT NULL DEFAULT 'business',
          entity_type TEXT NOT NULL,
          entity_id INTEGER NOT NULL,
          tag_id INTEGER NOT NULL,
          note TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(workspace, entity_type, entity_id, tag_id),
          FOREIGN KEY (tag_id) REFERENCES workspace_tags(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_entity_tags_lookup ON entity_tags(workspace, entity_type, entity_id);
        CREATE INDEX IF NOT EXISTS idx_entity_tags_tag ON entity_tags(workspace, tag_id);
      `);
    }
  },
  {
    id: '20260710_001_seed_longchao_false_kill_rebound_case',
    name: 'Seed Longchao false-kill rebound case',
    run: async (db: any) => {
      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      if (await migrationTableExists(db, 'product_archives')) {
        const archive = await dbGet<any>(
          db,
          `SELECT id, experience_note, risk_basis, pending_questions
           FROM product_archives
           WHERE category_name = ?
             AND object_name = ?
             AND COALESCE(variant_name, '') = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          ['纪念钞', '龙钞', '散张']
        );

        if (archive) {
          await dbRun(
            db,
            `UPDATE product_archives
             SET experience_note = ?,
                 risk_basis = ?,
                 pending_questions = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                archive.experience_note,
                '50元底仓、75元兑现',
                '实战案例：常关注主播看好龙钞，在弱市错杀区约50元建立几千张底仓，2026-07-10 左右约75元兑现，单张约+25元，收益约50%，周期不到两个月。这个案例验证：龙头品种弱市错杀时，如果仍有人持续惦记且有资金愿意推动，低位底仓的赔率很舒服；加速拉升后要考虑兑现，不把信仰当卖点。'
              ),
              appendOnce(
                archive.risk_basis,
                '整刀先拉不能直接倒推散张',
                '风险补充：弱市淡季里龙钞突然拉升，更像有资金主动推动。标10/整刀先强不能直接倒推散张全面承接，后续仍要看散张是否站稳、回踩是否破位、真实成交是否跟上。'
              ),
              appendOnce(
                archive.pending_questions,
                '拉盘后散张是否补涨确认',
                '待确认：拉盘后散张是否补涨确认，标10带4/不带4能否守住抬升后的价格区间，是否有真实成交而非单纯挂高报价。'
              ),
              archive.id
            ]
          );

          if (await migrationTableExists(db, 'product_archive_stages')) {
            const existingStage = await dbGet<any>(
              db,
              `SELECT id
               FROM product_archive_stages
               WHERE archive_id = ?
                 AND stage_name = ?
                 AND COALESCE(is_deleted, 0) = 0
               LIMIT 1`,
              [archive.id, '弱市错杀底仓到拉盘兑现']
            );

            if (!existingStage) {
              await dbRun(
                db,
                `INSERT INTO product_archive_stages
                  (archive_id, stage_name, time_text, stage_type, price_start, price_high, price_low, price_end,
                   stage_summary, action_rule, evidence_note, confidence, sort_order, note, is_deleted, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'case', 3, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [
                  archive.id,
                  '弱市错杀底仓到拉盘兑现',
                  '2026年5月下旬至2026-07-10',
                  '弱市错杀 / 龙头资金记忆 / 拉盘兑现',
                  50,
                  75,
                  50,
                  75,
                  '弱市淡季中，龙钞仍有主播和资金持续惦记；50元附近错杀底仓，到75元附近兑现，不到两个月约50%收益。案例重点不是追涨，而是验证“有人愿意做的龙头”在错杀区的赔率。',
                  '错杀只做仍有人惦记、资金愿意推动的龙头；低位用底仓试错，拉升到40%-60%收益区间先考虑兑现一部分；加速后不把低吸逻辑变成追高逻辑。',
                  '来源：用户 2026-07-10 复盘口述，常关注主播实盘案例；75元为外部卖出案例，系统自动价格只作旁证。'
                ]
              );
            }
          }
        }
      }

      if (await migrationTableExists(db, 'category_profiles')) {
        const profile = await dbGet<any>(
          db,
          `SELECT id, experience_notes, decision_notes
           FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
           LIMIT 1`,
          ['纪念钞']
        );

        if (profile) {
          await dbRun(
            db,
            `UPDATE category_profiles
             SET experience_notes = ?,
                 decision_notes = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                profile.experience_notes,
                '弱市错杀底仓到拉盘兑现',
                '错杀打法验证：2026-07-10 用户复盘提到，常关注主播看好龙钞，在约50元附近持有几千张底仓，约75元卖出，收益约50%，周期不到两个月。这个案例说明：弱市里不是买所有下跌，而是买仍有人惦记、资金愿意推动的龙头错杀。'
              ),
              appendOnce(
                profile.decision_notes,
                '弱市错杀买龙头',
                '规则口径：弱市错杀优先看龙头、资金记忆、专业关注和真实承接；低位底仓舒服，加速拉盘后新仓不追或只等回踩。达到40%-60%收益区间时，先考虑兑现一部分，不把长期看好变成短线恋战。'
              ),
              profile.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'rule_experiences')) {
        const title = '龙钞弱市错杀底仓到拉盘兑现案例';
        const existingRule = await dbGet<any>(
          db,
          `SELECT id
           FROM rule_experiences
           WHERE title = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [title]
        );

        if (!existingRule) {
          await dbRun(
            db,
            `INSERT INTO rule_experiences
              (title, type, track, source_case, core_content, summary_conclusion, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              title,
              'case_rule',
              '纪念钞 / 龙钞 / 弱市错杀',
              '常关注主播龙钞案例：约50元附近底仓几千张，2026-07-10 左右约75元兑现，不到两个月收益约50%。',
              '错杀不是买所有下跌品，而是买仍有人惦记、资金愿意推动、市场记忆强的龙头。低位底仓是赔率点，拉盘加速后要从“低吸逻辑”切换到“兑现纪律”。',
              '弱市错杀买龙头，拉盘兑现，不恋战；龙钞验证了“有人愿意做”的品种比单纯便宜的品种更有弹性。',
              '用户 2026-07-10 复盘口述；用于认知中心和规则经验召回。75元为外部卖出案例，不等同于系统自动采集散张价格。'
            ]
          );
        }
      }
    }
  },
  {
    id: '20260710_002_seed_emotional_pump_no_chase_rule',
    name: 'Seed emotional pump no-chase hard rule',
    run: async (db: any) => {
      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      if (await migrationTableExists(db, 'rule_experiences')) {
        const title = '弱市情绪拉盘后手直接放弃';
        const existingRule = await dbGet<any>(
          db,
          `SELECT id
           FROM rule_experiences
           WHERE title = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [title]
        );

        if (!existingRule) {
          await dbRun(
            db,
            `INSERT INTO rule_experiences
              (title, type, track, source_case, core_content, summary_conclusion, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              title,
              'hard_rule',
              '情绪品 / 龙头错杀 / 资金拉盘',
              '龙钞 2026-07-10 复盘：弱市淡季里标10/整刀快速拉升，低位底仓者兑现，后手追高大概率接盘。',
              '凡是弱市里突然被资金情绪拉起来的品种，低位底仓可兑现，后手追高直接放弃。低位是错杀赔率，拉盘是情绪兑现，后手进去是接盘风险区。',
              '情绪拉盘后手，不看，不追，不接。',
              '人工摁死规则，不走复杂评分。适用于龙钞、纪念币、泡泡玛特及其它情绪资金推动品种；如果只有资金情绪推动、没有新的基本面变化，后手不把低吸逻辑拿来追高。'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'category_profiles')) {
        const profile = await dbGet<any>(
          db,
          `SELECT id, decision_notes
           FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
           LIMIT 1`,
          ['纪念钞']
        );

        if (profile) {
          await dbRun(
            db,
            `UPDATE category_profiles
             SET decision_notes = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                profile.decision_notes,
                '情绪拉盘后手',
                '人工红线：凡是弱市里突然被资金情绪拉起来的品种，低位底仓可兑现，后手追高直接放弃；情绪拉盘后手，不看，不追，不接。'
              ),
              profile.id
            ]
          );
        }
      }
    }
  },
  {
    id: '20260714_001_add_variant_xianyu_heat',
    name: 'Add manual Xianyu heat level to variants',
    run: async (db: any) => {
      await ensureMigrationColumn(
        db,
        'variants',
        'xianyu_heat_level',
        "TEXT NOT NULL DEFAULT 'none' CHECK (xianyu_heat_level IN ('none', 'low', 'medium', 'high', 'very_high'))"
      );
      await ensureMigrationColumn(db, 'variants', 'xianyu_heat_updated_at', 'TEXT');
    }
  },
  {
    id: '20260715_001_add_record_source_context',
    name: 'Preserve source context for derived business records',
    run: async (db: any) => {
      const tables = ['watchlist_items', 'business_reviews', 'rule_experiences', 'manual_todos'];
      for (const table of tables) {
        await ensureMigrationColumn(db, table, 'source_type', 'TEXT');
        await ensureMigrationColumn(db, table, 'source_id', 'TEXT');
        await ensureMigrationColumn(db, table, 'source_context_json', 'TEXT');
      }

      for (const table of tables) {
        if (await migrationTableExists(db, table)) {
          await dbExec(
            db,
            `CREATE INDEX IF NOT EXISTS ${quoteMigrationIdentifier(`idx_${table}_source`)} ON ${quoteMigrationIdentifier(table)}(source_type, source_id)`
          );
        }
      }
    }
  },
  {
    id: '20260715_002_extend_price_quality_alert_reviews',
    name: 'Bind quality alerts to corrections and immutable snapshots',
    run: async (db: any) => {
      const columns: Array<[string, string]> = [
        ['record_id', 'INTEGER'],
        ['alert_type', 'TEXT'],
        ['action', 'TEXT'],
        ['reviewed_by', 'TEXT'],
        ['correction_record_id', 'INTEGER'],
        ['basis_json', 'TEXT'],
        ['alert_snapshot_json', 'TEXT'],
        ['last_checked_at', 'TEXT']
      ];
      for (const [column, definition] of columns) {
        await ensureMigrationColumn(db, 'price_quality_alert_reviews', column, definition);
      }
      if (await migrationTableExists(db, 'price_quality_alert_reviews')) {
        await dbExec(db, 'CREATE INDEX IF NOT EXISTS idx_price_quality_alert_reviews_record ON price_quality_alert_reviews(record_id, alert_type, status)');
      }
    }
  },
  {
    id: '20260715_003_add_price_import_batches',
    name: 'Add idempotent price import batches',
    run: async (db: any) => {
      await dbExec(
        db,
        `CREATE TABLE IF NOT EXISTS price_import_batches (
          batch_id TEXT PRIMARY KEY,
          payload_hash TEXT NOT NULL,
          status TEXT NOT NULL CHECK(status IN ('processing', 'completed')),
          result_json TEXT,
          created_at TEXT NOT NULL,
          completed_at TEXT
        )`
      );
      await dbExec(db, 'CREATE INDEX IF NOT EXISTS idx_price_import_batches_created_at ON price_import_batches(created_at DESC)');
    }
  },
  {
    id: '20260716_001_add_manual_todo_completion_result',
    name: 'Add completion result to manual todos',
    run: async (db: any) => {
      await ensureMigrationColumn(db, 'manual_todos', 'completion_result', 'TEXT');
    }
  },
  {
    id: '20260716_002_add_price_import_previews',
    name: 'Persist price import previews for snapshot validation',
    run: async (db: any) => {
      await dbExec(
        db,
        `CREATE TABLE IF NOT EXISTS price_import_previews (
          batch_id TEXT PRIMARY KEY,
          payload_hash TEXT NOT NULL,
          preview_hash TEXT NOT NULL,
          preview_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          consumed_at TEXT
        )`
      );
      await dbExec(db, 'CREATE INDEX IF NOT EXISTS idx_price_import_previews_created_at ON price_import_previews(created_at DESC)');
    }
  },
  {
    id: '20260718_001_seed_crybaby_crying_bunny_source_mapping',
    name: 'Seed Crybaby crying bunny Qiandao source mapping',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      const category = await dbGet<any>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['泡泡玛特']
      );
      const object = category
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [category.id, '眼泪工厂']
        )
        : undefined;
      const variant = object
        ? await dbGet<any>(
          db,
          "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
          [object.id, '哭哭兔']
        )
        : undefined;
      const status = category && object && variant ? 'enabled' : 'unmapped';
      const note = status === 'enabled'
        ? '千岛眼泪工厂系列-搪胶脸毛绒盲盒；不要误接同名40元手办款'
        : '初始化时未找到泡泡玛特/眼泪工厂/哭哭兔主数据，请在数据源映射页面确认';
      const externalMeta = JSON.stringify({
        query: '眼泪工厂 哭哭兔',
        spu_id: '791072292330313271'
      });

      await dbRun(
        db,
        `INSERT OR IGNORE INTO source_mappings
           (source_key, source_name, external_key, external_name, external_meta_json,
            category_id, object_id, variant_id, category_name, object_name, variant_name,
            status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'qiandao_popmart',
          '千岛泡泡玛特',
          '791072292330313271',
          '哭哭兔',
          externalMeta,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '泡泡玛特',
          object?.name || '眼泪工厂',
          variant?.name || '哭哭兔',
          status,
          note
        ]
      );

      await dbRun(
        db,
        `UPDATE source_mappings
         SET source_name = ?,
             external_name = ?,
             external_meta_json = ?,
             category_id = ?,
             object_id = ?,
             variant_id = ?,
             category_name = ?,
             object_name = ?,
             variant_name = ?,
             status = CASE WHEN status = 'disabled' THEN status ELSE ? END,
             note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
             updated_at = CURRENT_TIMESTAMP
         WHERE source_key = ? AND external_key = ?`,
        [
          '千岛泡泡玛特',
          '哭哭兔',
          externalMeta,
          category?.id || null,
          object?.id || null,
          variant?.id || 0,
          category?.name || '泡泡玛特',
          object?.name || '眼泪工厂',
          variant?.name || '哭哭兔',
          status,
          note,
          'qiandao_popmart',
          '791072292330313271'
        ]
      );
    }
  },
  {
    id: '20260718_002_seed_crybaby_crying_bunny_history',
    name: 'Seed Crybaby crying bunny master data and price history',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))
        || !(await migrationTableExists(db, 'objects'))
        || !(await migrationTableExists(db, 'variants'))
        || !(await migrationTableExists(db, 'price_records'))) {
        return;
      }

      const now = new Date().toISOString();
      await dbRun(
        db,
        `INSERT OR IGNORE INTO categories (name, created_at, updated_at)
         VALUES (?, ?, ?)`,
        ['泡泡玛特', now, now]
      );
      const category = await dbGet<any>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['泡泡玛特']
      );
      if (!category) return;

      await dbRun(
        db,
        `INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at)
         VALUES (?, ?, ?, ?)`,
        [category.id, '眼泪工厂', now, now]
      );
      const object = await dbGet<any>(
        db,
        "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
        [category.id, '眼泪工厂']
      );
      if (!object) return;

      await dbRun(
        db,
        `INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at)
         VALUES (?, ?, ?, ?)`,
        [object.id, '哭哭兔', now, now]
      );
      const variant = await dbGet<any>(
        db,
        "SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
        [object.id, '哭哭兔']
      );
      if (!variant) return;

      const history: Array<[string, number]> = [
        ['2025-07-18', 220],
        ['2025-08-01', 210],
        ['2025-08-08', 172],
        ['2025-08-22', 150],
        ['2025-09-12', 142],
        ['2025-09-26', 132],
        ['2025-10-24', 129],
        ['2025-12-19', 128],
        ['2026-01-02', 142],
        ['2026-01-16', 154],
        ['2026-01-30', 171],
        ['2026-02-13', 186],
        ['2026-02-20', 193],
        ['2026-02-27', 174],
        ['2026-03-06', 155],
        ['2026-03-27', 161],
        ['2026-04-10', 141],
        ['2026-04-24', 138],
        ['2026-05-08', 154],
        ['2026-05-22', 178],
        ['2026-06-05', 177],
        ['2026-06-19', 189],
        ['2026-06-26', 206],
        ['2026-07-17', 238],
        ['2026-07-18', 240]
      ];

      for (const [date, price] of history) {
        await dbRun(
          db,
          `INSERT INTO price_records
             (date, category, object_name, variant, price, source, note, created_at, updated_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
           WHERE NOT EXISTS (
             SELECT 1
             FROM price_records
             WHERE date = ?
               AND category = ?
               AND object_name = ?
               AND COALESCE(variant, '') = ?
           )`,
          [
            date,
            '泡泡玛特',
            '眼泪工厂',
            '哭哭兔',
            price,
            '',
            '',
            now,
            now,
            date,
            '泡泡玛特',
            '眼泪工厂',
            '哭哭兔'
          ]
        );
      }

      if (await migrationTableExists(db, 'source_mappings')) {
        await dbRun(
          db,
          `UPDATE source_mappings
           SET category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE
                 WHEN status = 'disabled' THEN note
                 ELSE '千岛眼泪工厂系列-搪胶脸毛绒盲盒；不要误接同名40元手办款'
               END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            'qiandao_popmart',
            '791072292330313271'
          ]
        );
      }
    }
  },
  {
    id: '20260718_003_add_gold_silver_ratio_fx_auxiliary',
    name: 'Add USD/CNH auxiliary source for display-only gold silver ratio',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;
      const task = await dbGet<any>(
        db,
        "SELECT config_json FROM task_center_tasks WHERE task_key = 'precious_metal_market_update' LIMIT 1"
      );
      if (!task) return;

      let config: Record<string, any> = {};
      try {
        config = JSON.parse(String(task.config_json || '{}')) || {};
      } catch {
        config = {};
      }
      const configuredSymbols = Array.isArray(config.symbols)
        ? config.symbols.map((value: unknown) => String(value || '').trim().toUpperCase()).filter(Boolean)
        : String(config.symbols || 'XAUUSD,SGE_AGTD').split(',').map(value => value.trim().toUpperCase()).filter(Boolean);
      config.symbols = Array.from(new Set([...configuredSymbols, 'USDCNH']));
      if (!Number.isFinite(Number(config.task_timeout_minutes)) || Number(config.task_timeout_minutes) <= 0) {
        config.task_timeout_minutes = 30;
      }

      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET config_json = ?,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = 'precious_metal_market_update'`,
        [
          JSON.stringify(config),
          '每天拉取黄金现货、白银延期和美元兑人民币辅助数据；金银比只展示相对过热，不单独决定买卖'
        ]
      );
    }
  },
  {
    id: '20260719_001_create_self_cognition_profile',
    name: 'Create editable self cognition profile and immutable version history',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS self_cognition_profiles (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          version_label TEXT NOT NULL,
          profile_date TEXT NOT NULL,
          phase_title TEXT NOT NULL,
          phase_summary TEXT NOT NULL,
          content_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS self_cognition_profile_versions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          profile_id INTEGER NOT NULL DEFAULT 1,
          version_label TEXT NOT NULL,
          profile_date TEXT NOT NULL,
          change_note TEXT NOT NULL,
          phase_title TEXT NOT NULL,
          phase_summary TEXT NOT NULL,
          content_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (profile_id) REFERENCES self_cognition_profiles(id)
        );

        CREATE INDEX IF NOT EXISTS idx_self_cognition_profile_versions_date
          ON self_cognition_profile_versions(profile_id, datetime(created_at) DESC, id DESC);
      `);

      const existing = await dbGet<any>(db, 'SELECT id FROM self_cognition_profiles WHERE id = 1');
      if (existing) return;

      const seed = DEFAULT_SELF_COGNITION_PROFILE;
      const now = new Date().toISOString();
      const contentJson = JSON.stringify(seed.content);
      await dbRun(
        db,
        `INSERT INTO self_cognition_profiles
          (id, version_label, profile_date, phase_title, phase_summary, content_json, created_at, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
        [
          seed.versionLabel,
          seed.profileDate,
          seed.phaseTitle,
          seed.phaseSummary,
          contentJson,
          now,
          now
        ]
      );
      await dbRun(
        db,
        `INSERT INTO self_cognition_profile_versions
          (profile_id, version_label, profile_date, change_note, phase_title, phase_summary, content_json, created_at)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
        [
          seed.versionLabel,
          seed.profileDate,
          seed.changeNote,
          seed.phaseTitle,
          seed.phaseSummary,
          contentJson,
          now
        ]
      );
    }
  },
  {
    id: '20260728_001_clear_automated_longyinbi_price_notes',
    name: 'Remove automated Longyinbi price offset notes',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'price_records'))) return;

      await dbRun(
        db,
        `UPDATE price_records
         SET note = '',
             updated_at = CURRENT_TIMESTAMP
         WHERE category = '纪念币'
           AND object_name = '龙银币'
           AND variant IN ('2025年信泰评级', '2026年信泰评级')
           AND (
             TRIM(COALESCE(note, '')) GLOB '裸币价 *；信泰+*'
             OR TRIM(COALESCE(note, '')) GLOB '裸币价 *；信泰-*'
        )`
      );
    }
  },
  {
    id: '20260731_001_create_human_case_library',
    name: 'Create human behavior case library and seed first pattern cards',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS behavior_patterns (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          axis TEXT NOT NULL CHECK (axis IN ('market', 'human')),
          category TEXT NOT NULL CHECK (
            category IN ('market_structure', 'human_bias', 'execution_error', 'positive_discipline')
          ),
          summary TEXT NOT NULL DEFAULT '',
          trigger_phrases_json TEXT NOT NULL DEFAULT '[]',
          observable_actions_json TEXT NOT NULL DEFAULT '[]',
          mechanism TEXT NOT NULL DEFAULT '',
          risk_chain TEXT NOT NULL DEFAULT '',
          counter_question TEXT NOT NULL DEFAULT '',
          protective_action TEXT NOT NULL DEFAULT '',
          positive_counterpart TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
          sort_order INTEGER NOT NULL DEFAULT 0,
          note TEXT NOT NULL DEFAULT '',
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE UNIQUE INDEX IF NOT EXISTS ux_behavior_patterns_active_name
          ON behavior_patterns(axis, name)
          WHERE is_deleted = 0;
        CREATE INDEX IF NOT EXISTS idx_behavior_patterns_display
          ON behavior_patterns(is_deleted, status, axis, category, sort_order, id);

        CREATE TABLE IF NOT EXISTS behavior_cases (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          origin_type TEXT NOT NULL DEFAULT 'other' CHECK (
            origin_type IN ('self', 'other', 'public', 'unconfirmed')
          ),
          subject_alias TEXT NOT NULL DEFAULT '',
          source_note TEXT NOT NULL DEFAULT '',
          evidence_level TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (
            evidence_level IN ('first_hand', 'documented', 'second_hand', 'unconfirmed')
          ),
          case_date TEXT,
          track TEXT NOT NULL DEFAULT '',
          project_name TEXT NOT NULL DEFAULT '',
          background TEXT NOT NULL,
          visible_information TEXT NOT NULL DEFAULT '',
          pressure_context TEXT NOT NULL DEFAULT '',
          action_taken TEXT NOT NULL,
          result TEXT NOT NULL DEFAULT '',
          action_quality TEXT NOT NULL DEFAULT 'unknown' CHECK (
            action_quality IN ('good', 'flawed', 'bad', 'mixed', 'unknown')
          ),
          outcome_type TEXT NOT NULL DEFAULT 'unknown' CHECK (
            outcome_type IN ('profit', 'loss', 'avoided_loss', 'sold_early', 'ongoing', 'mixed', 'unknown')
          ),
          self_response TEXT NOT NULL,
          learn_to_keep TEXT NOT NULL DEFAULT '',
          learn_to_avoid TEXT NOT NULL DEFAULT '',
          applicability_boundary TEXT NOT NULL DEFAULT '',
          linked_rule_refs_json TEXT NOT NULL DEFAULT '[]',
          source_type TEXT NOT NULL DEFAULT '',
          source_id TEXT NOT NULL DEFAULT '',
          note TEXT NOT NULL DEFAULT '',
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_behavior_cases_list
          ON behavior_cases(is_deleted, case_date DESC, updated_at DESC, id DESC);
        CREATE INDEX IF NOT EXISTS idx_behavior_cases_origin
          ON behavior_cases(is_deleted, origin_type, action_quality, outcome_type);
        CREATE INDEX IF NOT EXISTS idx_behavior_cases_source
          ON behavior_cases(source_type, source_id, is_deleted);

        CREATE TABLE IF NOT EXISTS behavior_case_pattern_links (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          case_id INTEGER NOT NULL,
          pattern_id INTEGER NOT NULL,
          role TEXT NOT NULL DEFAULT 'secondary' CHECK (role IN ('primary', 'secondary')),
          note TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(case_id, pattern_id),
          FOREIGN KEY (case_id) REFERENCES behavior_cases(id) ON DELETE CASCADE,
          FOREIGN KEY (pattern_id) REFERENCES behavior_patterns(id) ON DELETE RESTRICT
        );

        CREATE INDEX IF NOT EXISTS idx_behavior_case_pattern_case
          ON behavior_case_pattern_links(case_id, role, pattern_id);
        CREATE INDEX IF NOT EXISTS idx_behavior_case_pattern_pattern
          ON behavior_case_pattern_links(pattern_id, role, case_id);
      `);

      const seedPatterns = [
        {
          name: '暴涨后崩跌',
          axis: 'market',
          category: 'market_structure',
          summary: '价格在情绪和资金推动下快速远离正常承接，随后因兑现、补货或增量买家不足而剧烈回落。',
          triggers: ['连续急涨', '价格远离正常消费逻辑', '全民讨论'],
          actions: ['高位追入', '把暴涨继续外推', '忽略退出流动性'],
          mechanism: '暴涨阶段的成交证明有人换手，不等于后续仍有足够增量资金承接。',
          riskChain: '急涨 → 情绪透支 → 后手接力变弱 → 高位回落 → 流动性收缩',
          counterQuestion: '如果今天没有这段涨幅，我还会认可当前价格和承接吗？',
          protectiveAction: '把急涨视为兑现窗口，重新检查增量买家、后续供给和退出深度。',
          positiveCounterpart: '分批兑现、保留主动权',
          sortOrder: 10
        },
        {
          name: '补货结构反转',
          axis: 'market',
          category: 'market_structure',
          summary: '供给从稀缺或慢放切换到连续、大范围或长期补货，原有稀缺逻辑失效。',
          triggers: ['多渠道补货', '无限制放货', '通货化'],
          actions: ['继续按稀缺品估值', '把补货当短期噪音'],
          mechanism: '供给结构变化会改变价格中枢，旧逻辑不能继续支撑原仓位。',
          riskChain: '补货扩大 → 稀缺溢价压缩 → 成交变慢 → 阴跌 → 库存挂树',
          counterQuestion: '现在支撑价格的还是稀缺，还是我不愿承认供给已经变了？',
          protectiveAction: '出现确定补货信号先减仓，再观察新供给下的真实承接。',
          positiveCounterpart: '逻辑变化时先降低风险',
          sortOrder: 20
        },
        {
          name: '弱市集中放量',
          axis: 'market',
          category: 'market_structure',
          summary: '市场承接偏弱时，多渠道或大批量供应在短期内集中释放。',
          triggers: ['弱市', '多渠道同时供货', '短期大量到货'],
          actions: ['只看题材和颜值', '把期货轻溢价当真实承接'],
          mechanism: '弱市资金有限，集中供给会优先打穿承接，题材加分无法抵消供需压力。',
          riskChain: '弱承接 → 集中到货 → 买盘不足 → 慢跌 → 被动退出',
          counterQuestion: '现有买盘真的能消化这批货，还是只在到货前维持表面价格？',
          protectiveAction: '优先看短期可流通量和到货节奏，必要时到货前主动退出。',
          positiveCounterpart: '先看承接容量，再看故事',
          sortOrder: 30
        },
        {
          name: '反抽不是止跌',
          axis: 'market',
          category: 'market_structure',
          summary: '下跌后的短期反弹只能证明出现买盘，不能单独证明结构已经反转。',
          triggers: ['暴跌后反弹', '单日大涨', '回到短期均线'],
          actions: ['把第一根反弹当反转', '忽略低点是否继续下移'],
          mechanism: '反抽可能来自空头回补、短线资金或流动性修复，结构确认需要后续路径。',
          riskChain: '深跌 → 技术反抽 → 误判反转 → 追入 → 再次下探',
          counterQuestion: '它只是弹了一下，还是已经证明止跌、承接和回踩质量？',
          protectiveAction: '继续观察后续几天走势、回踩质量和低点结构，不因单次反弹恢复权限。',
          positiveCounterpart: '等待结构确认',
          sortOrder: 40
        },
        {
          name: '资金拉盘',
          axis: 'market',
          category: 'market_structure',
          summary: '少量筹码、集中流量或资金推动造成短期价格快速抬升，真实成交不等于长期承接。',
          triggers: ['收货价持续抬高', '短期翻倍', '定向底货异常走强'],
          actions: ['把拉盘当基本面重估', '后手高位补票'],
          mechanism: '拉盘能制造成交和价格，但最终仍需要更晚的买家接住筹码。',
          riskChain: '筹码集中 → 快速抬价 → FOMO 接力 → 放量兑现 → 后手接盘',
          counterQuestion: '当前买家是终端需求，还是下一轮寻找接盘的资金？',
          protectiveAction: '低位仓可按计划兑现，后手不因真实成交而追高。',
          positiveCounterpart: '区分价格推动与真实需求',
          sortOrder: 50
        },
        {
          name: '贪婪与不兑现',
          axis: 'human',
          category: 'human_bias',
          summary: '盈利扩大后不断上调心理目标，把已经获得的主动权重新交给市场。',
          triggers: ['还能更高', '再多赚一点', '卖了就买不回来'],
          actions: ['暴涨不卖', '临时取消退出计划', '利润回吐后继续等'],
          mechanism: '浮盈会强化自我正确感，让人低估回撤和流动性变化。',
          riskChain: '盈利 → 自信增强 → 拒绝兑现 → 回撤 → 从主动卖出变成被迫处理',
          counterQuestion: '我是在执行原计划，还是因为已经赚钱而临时变得更贪？',
          protectiveAction: '上涨前写好阶梯退出，触发后不允许因为情绪上调全部目标。',
          positiveCounterpart: '分批兑现、接受卖飞',
          sortOrder: 110
        },
        {
          name: '恐惧与过度防守',
          axis: 'human',
          category: 'human_bias',
          summary: '上一轮损失或弱市背景压制新判断，把所有相似机会一票否决。',
          triggers: ['上次就被反撸', '这次肯定也不行', '还是别碰了'],
          actions: ['证据变化后仍拒绝重评', '把防守变成完全不观察'],
          mechanism: '近期痛苦经历会被高估，导致风险识别从保护升级为僵化回避。',
          riskChain: '旧损失阴影 → 拒绝重新观察 → 新证据被忽略 → 完全踏空',
          counterQuestion: '我是在识别当前风险，还是只是在躲避上一次的痛苦？',
          protectiveAction: '保留观察和小参与权，用当前证据重新判断，不用旧伤替代新分析。',
          positiveCounterpart: '风险敏感但允许重新验证',
          sortOrder: 120
        },
        {
          name: '沉没成本绑架决策',
          axis: 'human',
          category: 'human_bias',
          summary: '过去投入的时间、资金和情绪开始主导现在是否继续持有。',
          triggers: ['等回本', '已经拿这么久', '现在卖太亏', '再等等'],
          actions: ['死扛', '补仓摊平', '拒绝退出', '只谈成本不谈逻辑'],
          mechanism: '不甘心承认过去投入已经损失，把持有当成修复自尊而不是重新决策。',
          riskChain: '小亏 → 拖延 → 中亏 → 压力增加 → 被迫割肉 → 错过新机会',
          counterQuestion: '如果现在空仓，我还会在这个价格买入吗？',
          protectiveAction: '只按当前结构、未来概率、风险收益比和失效条件重新判断。',
          positiveCounterpart: '承认错误、归零判断、快速退出',
          sortOrder: 130
        },
        {
          name: '确认偏误与供给幻想',
          axis: 'human',
          category: 'human_bias',
          summary: '先相信不会补货或逻辑仍在，再主动寻找支持原判断的信息。',
          triggers: ['官方应该不会补', '这次只是小补', '价格还能扛住'],
          actions: ['忽略确定风险消息', '只关注有利信息', '用反弹证明自己正确'],
          mechanism: '持仓后更愿意保护原判断，容易把反证解释成暂时噪音。',
          riskChain: '先入为主 → 过滤反证 → 逻辑变化未处理 → 风险持续扩大',
          counterQuestion: '什么证据出现时，我愿意承认原判断已经失效？',
          protectiveAction: '持仓前写清反证条件，出现确定消息先减仓而不是先解释。',
          positiveCounterpart: '主动寻找反方证据',
          sortOrder: 140
        },
        {
          name: 'FOMO 与追高',
          axis: 'human',
          category: 'human_bias',
          summary: '因为别人赚钱、价格加速或错失感而在赔率恶化后补票。',
          triggers: ['大家都赚钱', '再不上就没机会', '原价没抢到只能追'],
          actions: ['高位补票', '忽略后续供给', '用上涨替代估值'],
          mechanism: '错失感会把“不参与的遗憾”放大，却压低高位接盘的真实风险。',
          riskChain: '看见暴涨 → 错失焦虑 → 高位追入 → 增量资金衰减 → 接盘',
          counterQuestion: '如果我没有看到别人已经赚钱，现在还愿意按这个价格参与吗？',
          protectiveAction: '错过原价不等于亏损，赔率不舒服时放弃后手补票。',
          positiveCounterpart: '允许踏空、等待下一次',
          sortOrder: 150
        },
        {
          name: '连续盈利后的自信膨胀',
          axis: 'human',
          category: 'human_bias',
          summary: '连续盈利后把概率兑现误当成能力得到证明，并主动扩大风险暴露。',
          triggers: ['这套方法已经证明了', '可以把仓位放大', '最近怎么做都对'],
          actions: ['超计划加仓', '降低风控标准', '把一次经验推广到所有场景'],
          mechanism: '近期盈利会让人低估运气和市场环境，高估判断的稳定性。',
          riskChain: '连续盈利 → 过度归因能力 → 扩仓 → 单次错误放大 → 回吐或打穿',
          counterQuestion: '我的能力真的提高了，还是当前环境刚好奖励了这套动作？',
          protectiveAction: '仓位上限与连续盈亏脱钩，扩容必须经过独立样本和边界验证。',
          positiveCounterpart: '盈利后仍保持原风控',
          sortOrder: 160
        },
        {
          name: '慢跌拖延与拒绝承认',
          axis: 'human',
          category: 'execution_error',
          summary: '没有单日暴跌就不断延后处理，把持续走弱误当成风险不大。',
          triggers: ['每天只跌一点', '损失还不大', '等反弹再卖'],
          actions: ['慢跌不减仓', '失效后继续观察', '用时间代替判断'],
          mechanism: '缓慢损失不够痛，容易让人持续推迟必须执行的动作。',
          riskChain: '轻微下跌 → 延后处理 → 承接继续变弱 → 仓位失去流动性 → 挂树',
          counterQuestion: '如果它今天一次性跌完这段幅度，我还会继续不处理吗？',
          protectiveAction: '按结构和连续弱化处理，不要求市场用暴跌提醒自己。',
          positiveCounterpart: '逻辑失效后及时降低风险',
          sortOrder: 210
        },
        {
          name: '快速退出与承认错误',
          axis: 'human',
          category: 'positive_discipline',
          summary: '核心条件失效时先降低风险，再复盘原因，不用自尊和沉没成本拖延。',
          triggers: ['逻辑失效', '风险边界被打穿', '证据与原判断冲突'],
          actions: ['先退出', '承认判断错误', '保留复盘记录'],
          mechanism: '把错误视为概率成本，而不是对个人能力的否定。',
          riskChain: '识别失效 → 快速退出 → 控制损失 → 复盘 → 保留下一次参与能力',
          counterQuestion: '现在最重要的是证明我对，还是保留重新决策的能力？',
          protectiveAction: '提前定义失效线，触发后优先执行，不在持仓中临时修改。',
          positiveCounterpart: '退出能力、错误修正',
          sortOrder: 310
        },
        {
          name: '按计划执行',
          axis: 'human',
          category: 'positive_discipline',
          summary: '在情绪最强时仍按照持仓前制定的分批、退出和风险计划行动。',
          triggers: ['达到计划价格', '风险条件触发', '仓位进入兑现区'],
          actions: ['分批卖出', '不临时上调全部目标', '接受卖飞'],
          mechanism: '用事前理性约束持仓后的贪婪、恐惧和自我证明。',
          riskChain: '事前计划 → 触发执行 → 控制回撤 → 结果复盘 → 纪律强化',
          counterQuestion: '这个动作是否来自持仓前的规则，而不是此刻的情绪？',
          protectiveAction: '保留计划快照，执行后按过程质量复盘，不用最高价倒推对错。',
          positiveCounterpart: '系统优先、接受不完美结果',
          sortOrder: 320
        },
        {
          name: '主动放弃与纪律优先',
          axis: 'human',
          category: 'positive_discipline',
          summary: '看懂机会但赔率、结构或能力边界不符合体系时，主动不参与。',
          triggers: ['不属于我的结构', '赔率不舒服', '证据不足'],
          actions: ['不追高', '保留观察', '等待更适合的机会'],
          mechanism: '不把每个看懂的机会都转化成仓位，接受踏空是风险成本。',
          riskChain: '识别边界 → 主动放弃 → 保留现金流 → 等待高赔率机会',
          counterQuestion: '我不参与是因为纪律成立，还是因为恐惧替代了判断？',
          protectiveAction: '记录放弃依据并后验复盘，区分正确放弃与过度防守。',
          positiveCounterpart: '等待、现金流保留',
          sortOrder: 330
        }
      ];

      for (const pattern of seedPatterns) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_patterns
            (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
             mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
             status, sort_order, note, is_deleted, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            pattern.name,
            pattern.axis,
            pattern.category,
            pattern.summary,
            JSON.stringify(pattern.triggers),
            JSON.stringify(pattern.actions),
            pattern.mechanism,
            pattern.riskChain,
            pattern.counterQuestion,
            pattern.protectiveAction,
            pattern.positiveCounterpart,
            pattern.sortOrder
          ]
        );
      }
    }
  },
  {
    id: '20260801_001_connect_human_case_sources',
    name: 'Connect human cases to immutable source snapshots',
    run: async (db: any) => {
      await ensureMigrationColumn(
        db,
        'behavior_cases',
        'source_snapshot_json',
        "TEXT NOT NULL DEFAULT '{}'"
      );
      await dbExec(db, `
        CREATE UNIQUE INDEX IF NOT EXISTS ux_behavior_cases_active_source
          ON behavior_cases(source_type, source_id)
          WHERE is_deleted = 0 AND source_type <> '' AND source_id <> '';
      `);
    }
  },
  {
    id: '20260801_002_make_decision_patterns_primary',
    name: 'Promote decision patterns and classify case evidence roles',
    run: async (db: any) => {
      await ensureMigrationColumn(
        db,
        'behavior_patterns',
        'maturity',
        "TEXT NOT NULL DEFAULT 'candidate'"
      );
      await ensureMigrationColumn(
        db,
        'behavior_cases',
        'evidence_role',
        "TEXT NOT NULL DEFAULT 'neutral'"
      );
      await dbExec(db, `
        CREATE INDEX IF NOT EXISTS idx_behavior_patterns_maturity
          ON behavior_patterns(is_deleted, status, category, maturity, sort_order, id);
        CREATE INDEX IF NOT EXISTS idx_behavior_cases_evidence_role
          ON behavior_cases(is_deleted, evidence_role, case_date DESC, id DESC);
      `);

      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET name = 'FOMO（错失焦虑）',
             summary = '因为别人赚钱、价格加速或错失感而高估不参与的遗憾，低估高位接盘的风险。',
             updated_at = CURRENT_TIMESTAMP
         WHERE axis = 'human'
           AND name = 'FOMO 与追高'
           AND is_deleted = 0`
      );
      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET name = '死扛与拖延',
             summary = '核心条件已经变弱或失效，却因为损失不够剧烈、等回本或不愿认错而持续拖延退出。',
             updated_at = CURRENT_TIMESTAMP
         WHERE axis = 'human'
           AND name = '慢跌拖延与拒绝承认'
           AND is_deleted = 0`
      );

      const decisionPatterns = [
        {
          name: '追高',
          summary: '在价格加速、赔率明显恶化以后，因为害怕错过而补票。',
          triggers: ['末端加速', '大家都赚钱', '再不上车就没机会'],
          actions: ['高位追入', '忽略回撤空间', '用上涨替代估值'],
          mechanism: '常由 FOMO、群体情绪和近期上涨共同触发。',
          riskChain: '价格加速 → 错失焦虑 → 高位追入 → 增量买家衰减 → 接盘或死扛',
          counterQuestion: '如果我没有看到别人已经赚钱，现在还愿意按这个价格参与吗？',
          protectiveAction: '重新计算盈亏比；末端加速不追，等待回踩或下一次机会。',
          counterpart: '允许踏空、等待确认',
          sortOrder: 210
        },
        {
          name: '过度下注',
          summary: '单次仓位超过现金流和退出容量，让一次普通判断错误升级成生存风险。',
          triggers: ['这次把握很大', '想一次赚够', '连续盈利后扩仓'],
          actions: ['重仓或满仓', '忽略退出容量', '用结果预期替代仓位边界'],
          mechanism: '过度自信会放大收益想象，却弱化对错误概率和流动性的感受。',
          riskChain: '高置信 → 过度下注 → 判断失误 → 无法从容退出 → 现金流受损',
          counterQuestion: '即使这次判断错了，这个仓位还允许我继续留在场内吗？',
          protectiveAction: '仓位服从现金流、退出容量和单次损失边界，不随情绪临时放大。',
          counterpart: '分批参与、保留现金流',
          sortOrder: 220
        },
        {
          name: '抢跑/没有等待',
          summary: '关键条件还没有得到确认，就因为看见机会而提前行动。',
          triggers: ['应该差不多了', '先进去再说', '怕确认后买不到'],
          actions: ['未确认止跌就买入', '供给未明就下注', '把猜测当证据'],
          mechanism: '行动冲动会把等待误解成错失，让人用仓位替代观察。',
          riskChain: '看到机会 → 跳过确认 → 提前入场 → 结构继续恶化 → 被动等待',
          counterQuestion: '我现在掌握的是证据，还是只是希望它成立？',
          protectiveAction: '列出必须出现的确认信号，信号未到只观察，不用仓位催促结果。',
          counterpart: '等待结构确认',
          sortOrder: 230
        },
        {
          name: '逻辑失效仍坚持',
          summary: '供给、需求、规则或市场结构已经改变，却继续沿用最初的持有理由。',
          triggers: ['只是暂时变化', '以后还会回来', '原逻辑长期没问题'],
          actions: ['忽略反证', '继续按旧中枢估值', '用反弹证明原判断'],
          mechanism: '确认偏误和路径依赖会保护旧判断，阻止人重新定价。',
          riskChain: '结构改变 → 拒绝更新 → 继续持有 → 新中枢下移 → 损失扩大',
          counterQuestion: '如果今天第一次看到这个标的，我还会使用原来的逻辑吗？',
          protectiveAction: '持有前写清失效条件；条件触发后归零重评，不能用成本维持旧逻辑。',
          counterpart: '主动寻找反证、归零判断',
          sortOrder: 240
        },
        {
          name: '没有退出机制',
          summary: '参与前只设计怎么买，没有提前规定何时兑现、何时认错和如何退出。',
          triggers: ['先买了再看', '涨到哪算哪', '跌了再研究'],
          actions: ['盈利不兑现', '失效后临时改规则', '退出全靠情绪'],
          mechanism: '持仓后贪婪和不甘心会接管决策，事后很难保持中立。',
          riskChain: '无退出计划 → 情绪持仓 → 错过主动窗口 → 回撤或流动性收缩 → 被迫处理',
          counterQuestion: '如果价格立刻朝两个方向运动，我分别准备怎么退出？',
          protectiveAction: '参与前同时写好兑现、失效和流动性退出方案，触发后按计划执行。',
          counterpart: '事前计划、分批兑现',
          sortOrder: 250
        }
      ];

      for (const pattern of decisionPatterns) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_patterns
            (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
             mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
             maturity, status, sort_order, note, is_deleted, created_at, updated_at)
           VALUES (?, 'human', 'execution_error', ?, ?, ?, ?, ?, ?, ?, ?,
                   'candidate', 'active', ?, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            pattern.name,
            pattern.summary,
            JSON.stringify(pattern.triggers),
            JSON.stringify(pattern.actions),
            pattern.mechanism,
            pattern.riskChain,
            pattern.counterQuestion,
            pattern.protectiveAction,
            pattern.counterpart,
            pattern.sortOrder
          ]
        );
      }
    }
  },
  {
    id: '20260801_003_separate_dead_hold_action_pattern',
    name: 'Separate dead-hold action from sunk-cost mechanism',
    run: async (db: any) => {
      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET name = '沉没成本与拒绝承认',
             category = 'human_bias',
             summary = '已经投入时间、金钱或情绪后，不愿承认原判断失效，并不断寻找继续等待的理由。',
             updated_at = CURRENT_TIMESTAMP
         WHERE axis = 'human'
           AND name IN ('慢跌拖延与拒绝承认', '死扛与拖延')
           AND is_deleted = 0`
      );
      await dbRun(
        db,
        `INSERT OR IGNORE INTO behavior_patterns
          (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
           mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
           maturity, status, sort_order, note, is_deleted, created_at, updated_at)
         VALUES ('死扛', 'human', 'execution_error',
                 '原始逻辑已经变弱或失效，却因为不甘心、等回本或害怕认错而拒绝退出。',
                 '["等回本","已经拿这么久","现在卖太亏"]',
                 '["拒绝退出","无边界补仓","只谈成本不谈结构"]',
                 '沉没成本、损失厌恶和确认偏误共同让人把过去投入带进当前决策。',
                 '小亏 → 拖延 → 中亏 → 心理压力增加 → 被迫退出',
                 '如果现在空仓，我还会按当前价格和结构重新买入吗？',
                 '忽略历史成本，按当前结构、未来概率、风险收益比和失效条件归零重评。',
                 '承认错误、归零判断、快速退出',
                 'candidate', 'active', 215, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
      );
    }
  },
  {
    id: '20260801_004_merge_duplicate_sunk_cost_mechanism',
    name: 'Merge duplicate sunk-cost mechanism patterns',
    run: async (db: any) => {
      const canonical = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_patterns
         WHERE name = '沉没成本绑架决策' AND is_deleted = 0
         ORDER BY id
         LIMIT 1`
      );
      const duplicate = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_patterns
         WHERE name = '沉没成本与拒绝承认' AND is_deleted = 0
         ORDER BY id
         LIMIT 1`
      );

      if (!duplicate) {
        return;
      }

      if (!canonical) {
        await dbRun(
          db,
          `UPDATE behavior_patterns
           SET name = '沉没成本绑架决策', updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [duplicate.id]
        );
        return;
      }

      await dbRun(
        db,
        `DELETE FROM behavior_case_pattern_links
         WHERE pattern_id = ?
           AND EXISTS (
             SELECT 1
             FROM behavior_case_pattern_links canonical_link
             WHERE canonical_link.case_id = behavior_case_pattern_links.case_id
               AND canonical_link.pattern_id = ?
           )`,
        [duplicate.id, canonical.id]
      );
      await dbRun(
        db,
        `UPDATE behavior_case_pattern_links
         SET pattern_id = ?, updated_at = CURRENT_TIMESTAMP
         WHERE pattern_id = ?`,
        [canonical.id, duplicate.id]
      );
      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET status = 'archived', is_deleted = 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [duplicate.id]
      );
    }
  },
  {
    id: '20260808_001_switch_longyinbi_2026_to_price_record_line',
    name: 'Switch Longyinbi 2026 source to airmb price record line',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'source_mappings'))) return;

      const row = await dbGet<any>(
        db,
        `SELECT id, external_key, external_meta_json, note
         FROM source_mappings
         WHERE source_key = ?
           AND category_name = ?
           AND object_name = ?
           AND variant_name = ?
         ORDER BY id DESC
         LIMIT 1`,
        ['airmb_longyinbi_presale', '纪念币', '龙银币', '2026年信泰评级']
      );
      if (!row) return;

      const externalKey = '25|line|selectedTime=2|2026龙银币';
      const metaJson = JSON.stringify({
        api_mode: 'price_record_line',
        goods_id: '25',
        selected_time: '2',
        price_offset: 0,
        price_offset_reason: '2026 龙银币改用爱藏价格线直采，不再从 2025 裸币加减价',
        start_date: '2026-07-05',
        start_date_reason: '2026 信泰评级旧历史来源不准，从 2026-07-05 起自动采集；旧历史由用户手工补'
      });
      const mappingNote = '源头改为爱藏 2026 龙银币价格线（id=25, selectedTime=2）；直采入库到 2026年信泰评级，不再使用 2025 裸币-70。';

      const conflict = await dbGet<any>(
        db,
        `SELECT id FROM source_mappings
         WHERE source_key = ?
           AND external_key = ?
           AND id != ?
         LIMIT 1`,
        ['airmb_longyinbi_presale', externalKey, row.id]
      );
      if (conflict) {
        await dbRun(
          db,
          `UPDATE source_mappings
           SET status = 'disabled',
               note = TRIM(COALESCE(note, '') || CASE WHEN COALESCE(note, '') = '' THEN '' ELSE '\n' END || '已由 2026 价格线映射接管'),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [conflict.id]
        );
      }

      await dbRun(
        db,
        `UPDATE source_mappings
         SET external_key = ?,
             external_name = ?,
             external_meta_json = ?,
             note = ?,
             status = 'enabled',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [externalKey, '2026龙银币', metaJson, mappingNote, row.id]
      );

      if (await migrationTableExists(db, 'variants')) {
        await dbRun(
          db,
          `UPDATE variants
           SET note = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE name = ?
             AND object_id IN (
               SELECT o.id
               FROM objects o
               JOIN categories c ON c.id = o.category_id
               WHERE c.name = ? AND o.name = ?
             )`,
          [
            '源头为爱藏 2026 龙银币价格线直采，不再按 2025 裸币加减价',
            '2026年信泰评级',
            '纪念币',
            '龙银币'
          ]
        );
      }

      if (await migrationTableExists(db, 'task_center_tasks')) {
        const task = await dbGet<any>(
          db,
          "SELECT id, config_json FROM task_center_tasks WHERE task_key = ?",
          ['longyinbi_price_update']
        );
        if (task) {
          let config: Record<string, any> = {};
          try {
            config = task.config_json ? JSON.parse(task.config_json) : {};
          } catch {
            config = {};
          }
          config.target_offsets = {
            ...(config.target_offsets || {}),
            '2025年信泰评级': 100,
            '2026年信泰评级': 0
          };
          config.target_start_dates = {
            ...(config.target_start_dates || {}),
            '2026年信泰评级': '2026-07-05'
          };
          const taskMessage = '每天抓取爱藏龙银币：2025年信泰评级=裸币+100；2026年信泰评级改用价格线直采（id=25）';
          await dbRun(
            db,
            `UPDATE task_center_tasks
             SET config_json = ?,
                 last_message = CASE
                   WHEN last_status = 'pending' OR last_message LIKE '每天抓取爱藏%' THEN ?
                   ELSE last_message
                 END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [JSON.stringify(config), taskMessage, task.id]
          );
        }
      }
    }
  },
  {
    id: '20260808_002_archive_objects_with_only_archived_variants',
    name: 'Archive objects whose variants are all archived',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      await dbRun(
        db,
        `UPDATE objects
         SET is_archived = 1,
             archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
             updated_at = CURRENT_TIMESTAMP
         WHERE COALESCE(is_archived, 0) = 0
           AND EXISTS (
             SELECT 1 FROM variants v WHERE v.object_id = objects.id
           )
           AND NOT EXISTS (
             SELECT 1
             FROM variants v
             WHERE v.object_id = objects.id
               AND COALESCE(v.is_archived, 0) = 0
           )`
      );
    }
  },
  {
    id: '20260812_001_add_situational_awareness_risk_case',
    name: 'Add Situational Awareness leverage and liquidity risk case',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      const title = 'Situational Awareness：看对大势却失去等待资格';
      let behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_cases
         WHERE title = ? AND is_deleted = 0
         ORDER BY id
         LIMIT 1`,
        [title]
      );

      if (!behaviorCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             note, is_deleted, created_at, updated_at)
           VALUES (?, 'public', ?, ?, 'documented', '2026-07-30',
                   'AI基础设施/公开股票', 'Situational Awareness基金', ?, ?, ?,
                   ?, ?, 'flawed', 'loss', 'negative',
                   ?, ?, ?, ?, ?, '', '', '{}', ?, 0,
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            'Leopold Aschenbrenner（利奥波德·阿申布伦纳）',
            '公开报道：Reuters、Axios，2026-07-30。关于“华尔街联合围剿”及 Citadel 后续具体获利的说法未作为已证实事实写入。',
            '基金把“AI发展将持续推高芯片、存储、数据中心和电力需求”的宏观判断，直接转化为高度集中的AI基础设施公开股票组合。前期收益和规模快速上升，随后又提高了风险暴露。',
            '公开报道确认：AI相关股票剧烈下跌后，基金遭遇严重损失和保证金压力；其公开股票组合中由经纪商杠杆融资的部分被转让，公开股票组合的大部分最终出售给 Citadel。大方向是否长期失效，当时并未得到证明。',
            '前期极高收益、规模膨胀和“提前看懂AI大趋势”的明星光环，容易把认知优势误当成仓位与杠杆也同样正确；而集中持仓同步回撤时，流动性和保证金要求迅速压缩等待时间。',
            '在高集中度基础上使用显著杠杆放大AI基础设施方向的风险暴露；回撤和保证金压力出现后，被迫快速去杠杆并出售大部分公开股票组合。',
            '基金失去了继续持有公开股票、等待长期逻辑兑现的主动权。这个结果不等于AI基础设施长期判断必然错误，却证明正确方向也可能被错误的仓位、杠杆和资金结构提前终结。',
            '即使我对大势高度确信，也不使用会被保证金剥夺等待权的杠杆；仓位必须允许核心判断暂时逆风，现金流必须允许我活到逻辑兑现。',
            '吸收其把AI宏观趋势拆到芯片、存储、数据中心和电力等“卖铲子”环节的结构化认知；同时把产业判断与组合生存能力分开评价。',
            '避免把认知优势当成风险管理的替代品，避免在连续暴利后提高集中度和杠杆，避免让融资期限短于逻辑兑现周期。',
            '适用于杠杆、集中持仓、融资库存及所有“方向可能对但时间等不起”的场景；不用于否定无杠杆、现金流可承受且退出边界清楚的集中研究。具体杠杆倍数不是本案例成立的必要条件。',
            JSON.stringify([
              '认知优势不能替代风险管理',
              '看对大势只能决定有没有机会；仓位、杠杆和现金流决定有没有资格等到兑现'
            ]),
            '核心结论：方向正确不等于能够活到方向兑现。所谓“被围剿”缺少充分证据，本案例只记录公开可核对的集中、杠杆、回撤、保证金压力与被迫出售链条。'
          ]
        );
        behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_cases
           WHERE title = ? AND is_deleted = 0
           ORDER BY id
           LIMIT 1`,
          [title]
        );
      }

      if (!behaviorCase) {
        throw new Error('Situational Awareness case could not be created');
      }

      const existingLinks = await dbGet<{ total: number }>(
        db,
        `SELECT COUNT(*) AS total
         FROM behavior_case_pattern_links
         WHERE case_id = ?`,
        [behaviorCase.id]
      );
      if (Number(existingLinks?.total || 0) === 0) {
        const patternLinks = [
          { name: '过度下注', role: 'primary' },
          { name: '暴涨后崩跌', role: 'secondary' },
          { name: '连续盈利后的自信膨胀', role: 'secondary' }
        ];

        for (const link of patternLinks) {
          const pattern = await dbGet<{ id: number }>(
            db,
            `SELECT id
             FROM behavior_patterns
             WHERE name = ? AND is_deleted = 0 AND status = 'active'
             ORDER BY id
             LIMIT 1`,
            [link.name]
          );
          if (!pattern) {
            throw new Error(`Required behavior pattern is missing: ${link.name}`);
          }
          await dbRun(
            db,
            `INSERT OR IGNORE INTO behavior_case_pattern_links
              (case_id, pattern_id, role, note, created_at, updated_at)
             VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [behaviorCase.id, pattern.id, link.role]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-situational-awareness-20260812', CURRENT_TIMESTAMP,
                   '人因案例库', 'create', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              originType: 'public',
              actionQuality: 'flawed',
              outcomeType: 'loss',
              primaryPattern: '过度下注'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20260812_002_merge_android_ai_supply_chain_case',
    name: 'Merge Android miss review with AI capacity crowding insight',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;

      await dbRun(
        db,
        `INSERT OR IGNORE INTO behavior_patterns
          (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
           mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
           maturity, status, sort_order, note, is_deleted, created_at, updated_at)
         VALUES ('产能挤占与二三阶传导', 'market', 'market_structure', ?, ?, ?, ?, ?, ?, ?, ?,
                 'candidate', 'active', 60, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          '高利润的新需求抢占有限产能，即使相邻市场的需求没有增加，也可能因供给被挤出而短缺涨价，并继续向零部件、整机、渠道和二级市场传导。',
          JSON.stringify(['高利润需求抢产能', '厂商调整产能或资本开支', '渠道库存下降', '终端成本开始抬升']),
          JSON.stringify(['只看直接受益者', '把所有相关零部件当成同一逻辑', '看到终端涨价就反推单一原因']),
          '市场通常先关注新增需求本身，容易忽略厂商会把有限产能转向利润更高的产品；被挤出的相邻市场可能在需求不变时出现供给收缩。',
          '大趋势新增需求 → 高利润环节抢产能 → 相邻产品供给弹性下降 → 零部件涨价或短缺 → 整机成本与渠道库存变化 → 终端和二级市场反应',
          '这条链里哪些产能真正共享，谁被挤出，终端变化又有哪些独立证据？',
          '逐层验证需求、产能分配、现货价格、渠道库存和终端成交；同时排除汇率、官方调价、换代、关税、库存释放和渠道炒作。',
          '沿供需关系寻找二阶、三阶机会，并保留反证'
        ]
      );
      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET summary = ?, trigger_phrases_json = ?, observable_actions_json = ?,
             mechanism = ?, risk_chain = ?, counter_question = ?, protective_action = ?,
             positive_counterpart = ?, updated_at = CURRENT_TIMESTAMP
         WHERE axis = 'market'
           AND name = '产能挤占与二三阶传导'
           AND is_deleted = 0`,
        [
          '高利润的新需求抢占有限产能，即使相邻市场的需求没有增加，也可能因供给被挤出而短缺涨价，并继续向零部件、整机、渠道和二级市场传导。',
          JSON.stringify(['高利润需求抢产能', '厂商调整产能或资本开支', '渠道库存下降', '终端成本开始抬升']),
          JSON.stringify(['只看直接受益者', '把所有相关零部件当成同一逻辑', '看到终端涨价就反推单一原因']),
          '市场通常先关注新增需求本身，容易忽略厂商会把有限产能转向利润更高的产品；被挤出的相邻市场可能在需求不变时出现供给收缩。',
          '大趋势新增需求 → 高利润环节抢产能 → 相邻产品供给弹性下降 → 零部件涨价或短缺 → 整机成本与渠道库存变化 → 终端和二级市场反应',
          '这条链里哪些产能真正共享，谁被挤出，终端变化又有哪些独立证据？',
          '逐层验证需求、产能分配、现货价格、渠道库存和终端成交；同时排除汇率、官方调价、换代、关税、库存释放和渠道炒作。',
          '沿供需关系寻找二阶、三阶机会，并保留反证'
        ]
      );

      await dbRun(
        db,
        `INSERT OR IGNORE INTO behavior_patterns
          (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
           mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
           maturity, status, sort_order, note, is_deleted, created_at, updated_at)
         VALUES ('推演链条过短', 'human', 'execution_error', ?, ?, ?, ?, ?, ?, ?, ?,
                 'candidate', 'active', 260, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          '已经识别大趋势，却只推到直接需求，没有继续追踪产能挤占、供给瓶颈和二阶、三阶价格传导，直到机会在终端价格上变得明显。',
          JSON.stringify(['大方向已经看懂', '只研究直接受益者', '等终端涨价后才发现传导']),
          JSON.stringify(['推演停在第一层', '没有建立传导观察链', '机会起飞后才回头解释']),
          '直接需求最醒目、最容易理解，而供给重分配和跨环节传导更慢、更隐蔽，容易被风险记忆或研究边界提前截断。',
          '看见大趋势 → 只推直接需求 → 漏掉产能挤占 → 二三阶短缺逐步兑现 → 终端价格已经起飞 → 只能踏空或冒险追高',
          '如果这个趋势会消耗稀缺资源，谁得到更多产能，谁会被挤出，短缺最终会传到哪里？',
          '发现大趋势后用八问模板继续推演并进入观察层；逐层补证据，价格起飞后仍重新计算赔率，不用事后逻辑追高。',
          '完整推演、提前观察、起飞后守纪律'
        ]
      );
      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET summary = ?, trigger_phrases_json = ?, observable_actions_json = ?,
             mechanism = ?, risk_chain = ?, counter_question = ?, protective_action = ?,
             positive_counterpart = ?, updated_at = CURRENT_TIMESTAMP
         WHERE axis = 'human'
           AND name = '推演链条过短'
           AND is_deleted = 0`,
        [
          '已经识别大趋势，却只推到直接需求，没有继续追踪产能挤占、供给瓶颈和二阶、三阶价格传导，直到机会在终端价格上变得明显。',
          JSON.stringify(['大方向已经看懂', '只研究直接受益者', '等终端涨价后才发现传导']),
          JSON.stringify(['推演停在第一层', '没有建立传导观察链', '机会起飞后才回头解释']),
          '直接需求最醒目、最容易理解，而供给重分配和跨环节传导更慢、更隐蔽，容易被风险记忆或研究边界提前截断。',
          '看见大趋势 → 只推直接需求 → 漏掉产能挤占 → 二三阶短缺逐步兑现 → 终端价格已经起飞 → 只能踏空或冒险追高',
          '如果这个趋势会消耗稀缺资源，谁得到更多产能，谁会被挤出，短缺最终会传到哪里？',
          '发现大趋势后用八问模板继续推演并进入观察层；逐层补证据，价格起飞后仍重新计算赔率，不用事后逻辑追高。',
          '完整推演、提前观察、起飞后守纪律'
        ]
      );

      const reviewTitle = '安卓机器：产业链推演只走一半，起飞后不追';
      let missedReview: { id: number } | undefined;
      if (await migrationTableExists(db, 'missed_projects')) {
        missedReview = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM missed_projects
           WHERE COALESCE(is_deleted, 0) = 0
             AND (title IN (?, ?) OR project_name = '安卓机器')
           ORDER BY CASE WHEN title = ? THEN 0 WHEN title = ? THEN 1 ELSE 2 END, id
           LIMIT 1`,
          [reviewTitle, '安卓机器主动放弃复盘', reviewTitle, '安卓机器主动放弃复盘']
        );
        if (!missedReview) {
          await dbRun(
            db,
            `INSERT INTO missed_projects
              (title, track, project_name, source, review_date, miss_type, signal, reason,
               trend, exposed_problem, extracted_lesson, summary_conclusion, short_lesson,
               note, is_deleted, created_at, updated_at)
             VALUES (?, '电子产品', '安卓机器/消费级存储与整机', '本人复盘/产业链推演',
                     '2026-04-18', '前期推演不足；起飞后主动放弃', ?, ?, ?, ?, ?, ?, ?, ?,
                     0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              reviewTitle,
              '年前已判断AI会大量消耗算力、内存和存储；随后消费级存储、安卓手机等终端价格出现上行线索。',
              '推演只停在AI直接需要什么，没有继续追踪高利润需求如何挤占有限产能、消费级供给如何收缩以及价格如何向整机和二级市场传导；同时以前被安卓机器反撸的经历提高了参与门槛。',
              '二阶、三阶传导逐步被市场看见，早期低赔率窗口已经错过；价格起飞后选择不追，避免把认知踏空继续变成高位接盘。',
              '产业链推演能力只走了一半：看到了大趋势，却没有把“产能挤占 → 相邻供给收缩 → 终端涨价”变成持续观察链。',
              '大趋势出现后连续追问直接需求、上游依赖、最慢供给、产能挤出、短缺传导、最终标的、预期定价和风险边界；先进入观察，不因单点逻辑直接下结论。',
              '前期漏掉的是推演深度，后期守住的是不追高纪律；两件事要分开评价。',
              '大趋势只是入口，真正的机会往往藏在趋势造成的第二阶、第三阶供需变化里。',
              '2026-08-12合并原“安卓机器主动放弃复盘”和AI存储产能挤占复盘。CPU、GPU、HBM、DRAM、NAND的约束不同，不能统称AI抢产能；终端涨价还需排除汇率、官方调价、换代、关税、库存和炒作。'
            ]
          );
          missedReview = await dbGet<{ id: number }>(
            db,
            'SELECT id FROM missed_projects WHERE title = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY id LIMIT 1',
            [reviewTitle]
          );
        } else {
          await dbRun(
            db,
            `UPDATE missed_projects
             SET title = ?, track = '电子产品', project_name = '安卓机器/消费级存储与整机',
                 source = '本人复盘/产业链推演', miss_type = '前期推演不足；起飞后主动放弃',
                 signal = ?, reason = ?, trend = ?, exposed_problem = ?, extracted_lesson = ?,
                 summary_conclusion = ?, short_lesson = ?, note = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              reviewTitle,
              '年前已判断AI会大量消耗算力、内存和存储；随后消费级存储、安卓手机等终端价格出现上行线索。',
              '推演只停在AI直接需要什么，没有继续追踪高利润需求如何挤占有限产能、消费级供给如何收缩以及价格如何向整机和二级市场传导；同时以前被安卓机器反撸的经历提高了参与门槛。',
              '二阶、三阶传导逐步被市场看见，早期低赔率窗口已经错过；价格起飞后选择不追，避免把认知踏空继续变成高位接盘。',
              '产业链推演能力只走了一半：看到了大趋势，却没有把“产能挤占 → 相邻供给收缩 → 终端涨价”变成持续观察链。',
              '大趋势出现后连续追问直接需求、上游依赖、最慢供给、产能挤出、短缺传导、最终标的、预期定价和风险边界；先进入观察，不因单点逻辑直接下结论。',
              '前期漏掉的是推演深度，后期守住的是不追高纪律；两件事要分开评价。',
              '大趋势只是入口，真正的机会往往藏在趋势造成的第二阶、第三阶供需变化里。',
              '2026-08-12合并原“安卓机器主动放弃复盘”和AI存储产能挤占复盘。CPU、GPU、HBM、DRAM、NAND的约束不同，不能统称AI抢产能；终端涨价还需排除汇率、官方调价、换代、关税、库存和炒作。',
              missedReview.id
            ]
          );
        }
      }

      if (missedReview && await migrationTableExists(db, 'behavior_cases')) {
        const legacyCaseTitle = '安卓机器：看懂也不追，纪律优先';
        const mergedCaseTitle = '安卓机器：大趋势只推演一半，起飞后仍不追';
        let behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_cases
           WHERE is_deleted = 0
             AND ((source_type = 'missed_project' AND source_id = ?) OR title IN (?, ?))
           ORDER BY CASE WHEN source_type = 'missed_project' AND source_id = ? THEN 0 ELSE 1 END, id
           LIMIT 1`,
          [String(missedReview.id), mergedCaseTitle, legacyCaseTitle, String(missedReview.id)]
        );

        if (!behaviorCase) {
          const sourceSnapshot = JSON.stringify({
            sourceType: 'missed_project',
            sourceId: String(missedReview.id),
            sourceModule: '错过复盘',
            sourceTitle: reviewTitle,
            sourceDate: '2026-04-18',
            sourcePath: `/review/missed?recordId=${missedReview.id}`,
            capturedBy: 'migration-20260812_002'
          });
          await dbRun(
            db,
            `INSERT INTO behavior_cases
              (title, origin_type, subject_alias, source_note, evidence_level, case_date,
               track, project_name, background, visible_information, pressure_context,
               action_taken, result, action_quality, outcome_type, evidence_role,
               self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
               linked_rule_refs_json, source_type, source_id, source_snapshot_json,
               note, is_deleted, created_at, updated_at)
             VALUES (?, 'self', '本人', ?, 'first_hand', '2026-04-18',
                     '电子产品', '安卓机器/消费级存储与整机', ?, ?, ?, ?, ?,
                     'mixed', 'mixed', 'boundary', ?, ?, ?, ?, ?,
                     'missed_project', ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              mergedCaseTitle,
              `合并自错过复盘#${missedReview.id}；2026-08-12补充产业链二三阶推演。`,
              '年前已经识别AI会大量消耗算力、内存和存储，但产业链推演停在直接需求，没有继续研究高利润产品挤占产能后，消费级存储和整机市场会发生什么。过去被安卓机器反撸的经历又提高了行动门槛。',
              '可见的第一层是AI服务器需要HBM、服务器级DRAM、NAND和更多基础设施；需要继续验证的后续链是产能与资本开支倾斜、消费级供给弹性下降、零部件现货变化、整机BOM与渠道库存变化，最终才是安卓手机、PC、游戏机等终端价格。',
              '旧亏损带来的防守心态，与终端行情逐步起飞后的错失感同时存在。最容易犯的错是：前期没有继续研究，后期又用“我早就看对AI”给追高找理由。',
              '前期没有建立产能挤占和终端传导观察链；等安卓机器行情已经明显后，选择不追高。',
              '错过了早期较舒服的研究和参与窗口，但守住了起飞后不追的纪律。后续终端涨价不能全部归因于AI，还需逐项排除汇率、官方调价、型号切换、关税、渠道库存和炒作。',
              '以后发现大趋势，先用八问模板把直接需求、上游依赖、供给瓶颈、产能挤出、短缺传导、最终标的、预期定价和风险边界走完，并进入观察层；如果等价格已经起飞，仍按当下赔率决定，不拿早期判断给追高开绿灯。',
              '保留对大趋势和上游变化的敏感度，也保留错过后不追高的纪律。',
              '避免推演只走第一层，避免把CPU、GPU、HBM、DRAM、NAND混成同一个供给逻辑，也避免用终端上涨事后反推单一原因。',
              '适用于大趋势造成供给重分配的跨品类机会；每条链都必须有共享产能、供给变化、渠道库存和真实成交证据。未经验证只进观察层，不自动形成买入结论。',
              JSON.stringify([
                '大趋势只是入口，真正的机会往往藏在趋势造成的第二阶、第三阶供需变化里',
                '先把因果链验证完整；价格起飞后仍不追高'
              ]),
              String(missedReview.id),
              sourceSnapshot,
              '合并原安卓主动放弃案例与AI存储传导复盘；前期能力缺口和后期正确纪律分开评价，不用事后涨幅否定当时不追高。'
            ]
          );
          behaviorCase = await dbGet<{ id: number }>(
            db,
            `SELECT id
             FROM behavior_cases
             WHERE source_type = 'missed_project' AND source_id = ? AND is_deleted = 0
             ORDER BY id LIMIT 1`,
            [String(missedReview.id)]
          );
        } else {
          await dbRun(
            db,
            `UPDATE behavior_cases
             SET title = ?, origin_type = 'self', subject_alias = '本人', source_note = ?,
                 evidence_level = 'first_hand', case_date = '2026-04-18', track = '电子产品',
                 project_name = '安卓机器/消费级存储与整机', background = ?,
                 visible_information = ?, pressure_context = ?, action_taken = ?, result = ?,
                 action_quality = 'mixed', outcome_type = 'mixed', evidence_role = 'boundary',
                 self_response = ?, learn_to_keep = ?, learn_to_avoid = ?,
                 applicability_boundary = ?, linked_rule_refs_json = ?,
                 source_type = 'missed_project', source_id = ?, note = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              mergedCaseTitle,
              `合并自错过复盘#${missedReview.id}；2026-08-12补充产业链二三阶推演。`,
              '年前已经识别AI会大量消耗算力、内存和存储，但产业链推演停在直接需求，没有继续研究高利润产品挤占产能后，消费级存储和整机市场会发生什么。过去被安卓机器反撸的经历又提高了行动门槛。',
              '可见的第一层是AI服务器需要HBM、服务器级DRAM、NAND和更多基础设施；需要继续验证的后续链是产能与资本开支倾斜、消费级供给弹性下降、零部件现货变化、整机BOM与渠道库存变化，最终才是安卓手机、PC、游戏机等终端价格。',
              '旧亏损带来的防守心态，与终端行情逐步起飞后的错失感同时存在。最容易犯的错是：前期没有继续研究，后期又用“我早就看对AI”给追高找理由。',
              '前期没有建立产能挤占和终端传导观察链；等安卓机器行情已经明显后，选择不追高。',
              '错过了早期较舒服的研究和参与窗口，但守住了起飞后不追的纪律。后续终端涨价不能全部归因于AI，还需逐项排除汇率、官方调价、型号切换、关税、渠道库存和炒作。',
              '以后发现大趋势，先用八问模板把直接需求、上游依赖、供给瓶颈、产能挤出、短缺传导、最终标的、预期定价和风险边界走完，并进入观察层；如果等价格已经起飞，仍按当下赔率决定，不拿早期判断给追高开绿灯。',
              '保留对大趋势和上游变化的敏感度，也保留错过后不追高的纪律。',
              '避免推演只走第一层，避免把CPU、GPU、HBM、DRAM、NAND混成同一个供给逻辑，也避免用终端上涨事后反推单一原因。',
              '适用于大趋势造成供给重分配的跨品类机会；每条链都必须有共享产能、供给变化、渠道库存和真实成交证据。未经验证只进观察层，不自动形成买入结论。',
              JSON.stringify([
                '大趋势只是入口，真正的机会往往藏在趋势造成的第二阶、第三阶供需变化里',
                '先把因果链验证完整；价格起飞后仍不追高'
              ]),
              String(missedReview.id),
              '合并原安卓主动放弃案例与AI存储传导复盘；前期能力缺口和后期正确纪律分开评价，不用事后涨幅否定当时不追高。',
              behaviorCase.id
            ]
          );
        }

        if (!behaviorCase) {
          throw new Error('Merged Android supply-chain case could not be created');
        }

        await dbRun(db, 'DELETE FROM behavior_case_pattern_links WHERE case_id = ?', [behaviorCase.id]);
        const patternLinks = [
          { name: '推演链条过短', role: 'primary' },
          { name: '产能挤占与二三阶传导', role: 'secondary' },
          { name: '恐惧与过度防守', role: 'secondary' }
        ];
        for (const link of patternLinks) {
          const pattern = await dbGet<{ id: number }>(
            db,
            `SELECT id
             FROM behavior_patterns
             WHERE name = ? AND is_deleted = 0 AND status = 'active'
             ORDER BY id LIMIT 1`,
            [link.name]
          );
          if (!pattern) throw new Error(`Required behavior pattern is missing: ${link.name}`);
          await dbRun(
            db,
            `INSERT INTO behavior_case_pattern_links
              (case_id, pattern_id, role, note, created_at, updated_at)
             VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [behaviorCase.id, pattern.id, link.role]
          );
        }

        if (await migrationTableExists(db, 'audit_logs')) {
          await dbRun(
            db,
            `INSERT OR IGNORE INTO audit_logs
              (id, timestamp, module, action, target, status, detail, entity_id,
               path, domain, workspace, created_at, updated_at)
             VALUES ('audit-human-case-android-ai-transmission-20260812', CURRENT_TIMESTAMP,
                     '人因案例库', 'update', ?, 'success', ?, ?, '/review/human-cases',
                     'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              mergedCaseTitle,
              JSON.stringify({
                merged: true,
                actionQuality: 'mixed',
                outcomeType: 'mixed',
                primaryPattern: '推演链条过短'
              }),
              String(behaviorCase.id)
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'event_records')) {
        await dbRun(
          db,
          `UPDATE event_records
           SET description = ?, impact = ?, note = ?, updated_at = CURRENT_TIMESTAMP
           WHERE title = 'AI需求推动存储价格上涨并向整机传导'
             AND COALESCE(is_deleted, 0) = 0`,
          [
            'AI需求不只直接增加算力、存储和电力消耗，还可能通过高利润产品抢占有限产能：产能和资本开支向HBM、服务器级DRAM等环节倾斜后，消费级DRAM/NAND的供给弹性可能下降，再向内存、SSD、整机BOM、渠道库存和二级价格传导。',
            '真正需要追踪的是“产能挤占 → 相邻供给收缩 → 零部件现货变化 → 整机和二级成交”的证据链，而不是看到AI上涨就直接购买所有相关商品。',
            '该事件已与“安卓机器：产业链推演只走一半，起飞后不追”合并提炼。CPU、GPU、HBM、DRAM、NAND约束不同；终端变化还需排除汇率、官方调价、型号切换、关税、库存释放和渠道炒作。'
          ]
        );
      }

      if (await migrationTableExists(db, 'rule_experiences')) {
        const ruleTitle = '大趋势要继续推演产能挤占和二三阶供需变化';
        const oldRuleTitle = '电子产品上游成本冲击不能只按迭代贬值看';
        let rule = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM rule_experiences
           WHERE title IN (?, ?) AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE WHEN title = ? THEN 0 ELSE 1 END, id
           LIMIT 1`,
          [ruleTitle, oldRuleTitle, ruleTitle]
        );
        if (!rule) {
          await dbRun(
            db,
            `INSERT INTO rule_experiences
              (title, type, track, source_case, core_content, summary_conclusion, note,
               is_deleted, created_at, updated_at)
             VALUES (?, '产业传导/机会推演规则', '跨品类/电子产品', ?, ?, ?, ?,
                     0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              ruleTitle,
              '安卓机器产业链推演踏空；AI需求推动存储价格上涨并向整机传导',
              '发现大趋势后依次追问八层：1.直接需要什么；2.这些东西又需要什么；3.哪里供给扩张最慢；4.产能倾斜后谁会被挤出；5.被挤出的市场是否短缺涨价；6.最终传到什么商品、公司或资产；7.预期是否已被价格打满；8.当前是否符合风险体系。',
              '大趋势只是入口，真正的机会往往藏在趋势造成的第二阶、第三阶供需变化里。',
              '模板只负责进入观察和补证据，不自动生成操作结论。必须验证共享产能和真实传导，并排除汇率、官方调价、型号切换、关税、渠道库存及炒作；价格已经起飞后仍重新计算赔率。'
            ]
          );
        } else {
          await dbRun(
            db,
            `UPDATE rule_experiences
             SET title = ?, type = '产业传导/机会推演规则', track = '跨品类/电子产品',
                 source_case = ?, core_content = ?, summary_conclusion = ?, note = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              ruleTitle,
              '安卓机器产业链推演踏空；AI需求推动存储价格上涨并向整机传导',
              '发现大趋势后依次追问八层：1.直接需要什么；2.这些东西又需要什么；3.哪里供给扩张最慢；4.产能倾斜后谁会被挤出；5.被挤出的市场是否短缺涨价；6.最终传到什么商品、公司或资产；7.预期是否已被价格打满；8.当前是否符合风险体系。',
              '大趋势只是入口，真正的机会往往藏在趋势造成的第二阶、第三阶供需变化里。',
              '模板只负责进入观察和补证据，不自动生成操作结论。必须验证共享产能和真实传导，并排除汇率、官方调价、型号切换、关税、渠道库存及炒作；价格已经起飞后仍重新计算赔率。',
              rule.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'speculation_cycle_records')) {
        await dbRun(
          db,
          `UPDATE speculation_cycle_records
           SET cycle_pattern = '大趋势 - 产能挤占 - 二三阶供需传导型',
               rise_nature = 'AI高利润需求争夺有限产能，消费级供给弹性下降后再向零部件、整机和二级市场传导',
               final_result = '已观察到存储零部件和部分终端价格变化；安卓案例证明前期推演不足会踏空，但每个终端的真实因果仍需逐项验证。',
               future_action_rule = '用八问模板向外推演并先进入观察层；确认共享产能、供给变化、渠道库存和真实成交后再评估机会，价格起飞后不追。',
               summary = '大趋势的直接受益通常最先被市场看见，更隐蔽的机会可能来自高利润需求挤占产能后，对相邻市场造成的二阶、三阶供需变化。',
               lesson = '年前看到了AI吃算力、内存和存储，却没有继续追踪产能挤占、消费级供给变化和终端传导。能力缺口是推演深度，不是事后应该追高。',
               note = '关联案例：安卓机器产业链推演踏空。该记录只提供观察框架，不自动影响交易或生意决策。',
               updated_at = CURRENT_TIMESTAMP
           WHERE category_name = '电子产品'
             AND object_name = '存储/整机传导'`
        );
      }
    }
  },
  {
    id: '20260819_001_add_silver_market_late_refresh',
    name: 'Add late silver market catch-up task',
    sql: `
      INSERT INTO task_center_tasks
        (task_key, name, domain, workspace, task_type, enabled, schedule_time,
         schedule_days, priority, config_json, last_status, last_message,
         created_at, updated_at)
      VALUES
        (
          'precious_metal_silver_catchup',
          '白银大盘晚间补抓',
          'market',
          'business',
          'precious_metal_market_update',
          1,
          '21:10',
          'work_days',
          35,
          '{"symbols":["SGE_AGTD"],"freshness_symbols":["SGE_AGTD"],"require_current_date":true,"retry_when_stale":true,"retry_after_minutes":30,"task_timeout_minutes":30}',
          'pending',
          '晚间单独检查上金所白银；当天数据尚未发布时每30分钟重试',
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        )
      ON CONFLICT(task_key) DO UPDATE SET
        name = excluded.name,
        domain = excluded.domain,
        workspace = excluded.workspace,
        task_type = excluded.task_type,
        enabled = excluded.enabled,
        schedule_time = excluded.schedule_time,
        schedule_days = excluded.schedule_days,
        priority = excluded.priority,
        config_json = excluded.config_json,
        updated_at = CURRENT_TIMESTAMP;
    `
  },
  {
    id: '20260820_001_normalize_precious_metal_master_data',
    name: 'Normalize precious metal objects without placeholder variants',
    sql: `
      INSERT OR IGNORE INTO categories
        (name, is_archived, archived_at, created_at, updated_at)
      VALUES
        ('贵金属', 0, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

      UPDATE categories
      SET is_archived = 0,
          archived_at = NULL,
          updated_at = CURRENT_TIMESTAMP
      WHERE name = '贵金属';

      INSERT OR IGNORE INTO objects
        (category_id, name, is_archived, archived_at, created_at, updated_at)
      SELECT id, '黄金', 0, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      FROM categories
      WHERE name = '贵金属';

      INSERT OR IGNORE INTO objects
        (category_id, name, is_archived, archived_at, created_at, updated_at)
      SELECT id, '白银', 0, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      FROM categories
      WHERE name = '贵金属';

      INSERT OR IGNORE INTO objects
        (category_id, name, is_archived, archived_at, created_at, updated_at)
      SELECT id, '其它', 0, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      FROM categories
      WHERE name = '贵金属';

      UPDATE objects
      SET is_archived = CASE WHEN name IN ('黄金', '白银', '其它') THEN 0 ELSE 1 END,
          archived_at = CASE
            WHEN name IN ('黄金', '白银', '其它') THEN NULL
            ELSE COALESCE(archived_at, CURRENT_TIMESTAMP)
          END,
          updated_at = CURRENT_TIMESTAMP
      WHERE category_id = (SELECT id FROM categories WHERE name = '贵金属');

      DELETE FROM variants
      WHERE object_id IN (
        SELECT o.id
        FROM objects o
        JOIN categories c ON c.id = o.category_id
        WHERE c.name = '贵金属'
          AND o.name IN ('黄金', '白银', '其它')
      );
    `
  },
  {
    id: '20260822_001_add_case_pricing_analysis_and_collectible_samples',
    name: 'Add case price formation analysis and collectible scarcity samples',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      await ensureMigrationColumn(
        db,
        'behavior_cases',
        'pricing_analysis_json',
        "TEXT NOT NULL DEFAULT '{}'"
      );

      const oldResearchPattern = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_patterns
         WHERE axis = 'human' AND name = '推演链条过短' AND is_deleted = 0
         ORDER BY id LIMIT 1`
      );
      const existingResearchPattern = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_patterns
         WHERE axis = 'human' AND name = '研究与推演停在表层' AND is_deleted = 0
         ORDER BY id LIMIT 1`
      );

      let researchPatternId = existingResearchPattern?.id || oldResearchPattern?.id;
      if (oldResearchPattern && existingResearchPattern && oldResearchPattern.id !== existingResearchPattern.id) {
        await dbRun(
          db,
          `DELETE FROM behavior_case_pattern_links
           WHERE pattern_id = ?
             AND EXISTS (
               SELECT 1 FROM behavior_case_pattern_links canonical
               WHERE canonical.case_id = behavior_case_pattern_links.case_id
                 AND canonical.pattern_id = ?
             )`,
          [oldResearchPattern.id, existingResearchPattern.id]
        );
        await dbRun(
          db,
          `UPDATE behavior_case_pattern_links
           SET pattern_id = ?, updated_at = CURRENT_TIMESTAMP
           WHERE pattern_id = ?`,
          [existingResearchPattern.id, oldResearchPattern.id]
        );
        await dbRun(
          db,
          `UPDATE behavior_patterns
           SET status = 'archived', is_deleted = 1, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [oldResearchPattern.id]
        );
        researchPatternId = existingResearchPattern.id;
      }

      if (!researchPatternId) {
        await dbRun(
          db,
          `INSERT INTO behavior_patterns
            (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
             mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
             maturity, status, sort_order, note, is_deleted, created_at, updated_at)
           VALUES ('研究与推演停在表层', 'human', 'execution_error', '', '[]', '[]', '', '', '', '', '',
                   'candidate', 'active', 260, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
        );
        const inserted = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_patterns
           WHERE axis = 'human' AND name = '研究与推演停在表层' AND is_deleted = 0
           ORDER BY id LIMIT 1`
        );
        researchPatternId = inserted?.id;
      }

      if (!researchPatternId) throw new Error('Research depth behavior pattern could not be created');
      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET name = '研究与推演停在表层',
             category = 'execution_error',
             summary = ?, trigger_phrases_json = ?, observable_actions_json = ?,
             mechanism = ?, risk_chain = ?, counter_question = ?, protective_action = ?,
             positive_counterpart = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          '已经看见值得研究的方向，却停在基础价格、直接需求或表面标签，没有继续拆解价值层级、稀缺交集、供给结构和定价者，等高溢价出现后才看见完整机会。',
          JSON.stringify(['大方向已经看懂', '普通品就这个价', '这些标签应该差不多', '等价格出来再研究']),
          JSON.stringify(['研究停在第一层', '没有建立关键条件观察表', '机会起飞后才回头补逻辑']),
          '表层信息最容易取得，也最容易形成“已经理解”的错觉；真正决定赔率的条件交集、供给边界和定价结构没有进入持续观察。',
          '看见方向或标的 → 只研究基础层 → 漏掉关键条件交集 → 稀缺溢价被市场发现 → 只能踏空或冒险追高',
          '这个市场的价格由哪几层组成，哪些条件的交集决定稀缺，谁在定价，又由谁提供退出？',
          '发现方向后继续拆解价值层级、条件交集、真实供给、买家类型、实际成交和退出深度；未经验证先放观察层，价格起飞后仍不追高。',
          '持续深挖、结构拆解、提前观察、起飞后守纪律',
          researchPatternId
        ]
      );

      const upsertMarketPattern = async (pattern: {
        name: string;
        summary: string;
        triggers: string[];
        actions: string[];
        mechanism: string;
        riskChain: string;
        counterQuestion: string;
        protectiveAction: string;
        positiveCounterpart: string;
        sortOrder: number;
      }) => {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_patterns
            (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
             mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
             maturity, status, sort_order, note, is_deleted, created_at, updated_at)
           VALUES (?, 'market', 'market_structure', ?, ?, ?, ?, ?, ?, ?, ?,
                   'candidate', 'active', ?, '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            pattern.name,
            pattern.summary,
            JSON.stringify(pattern.triggers),
            JSON.stringify(pattern.actions),
            pattern.mechanism,
            pattern.riskChain,
            pattern.counterQuestion,
            pattern.protectiveAction,
            pattern.positiveCounterpart,
            pattern.sortOrder
          ]
        );
        await dbRun(
          db,
          `UPDATE behavior_patterns
           SET category = 'market_structure', summary = ?, trigger_phrases_json = ?,
               observable_actions_json = ?, mechanism = ?, risk_chain = ?,
               counter_question = ?, protective_action = ?, positive_counterpart = ?,
               sort_order = ?, updated_at = CURRENT_TIMESTAMP
           WHERE axis = 'market' AND name = ? AND is_deleted = 0`,
          [
            pattern.summary,
            JSON.stringify(pattern.triggers),
            JSON.stringify(pattern.actions),
            pattern.mechanism,
            pattern.riskChain,
            pattern.counterQuestion,
            pattern.protectiveAction,
            pattern.positiveCounterpart,
            pattern.sortOrder,
            pattern.name
          ]
        );
      };

      await upsertMarketPattern({
        name: '运营制造稀缺',
        summary: '通过专标、渠道门槛、粉丝身份和集中传播制造辨识度与稀缺叙事，再由组织化买盘逐级抬高价格。',
        triggers: ['网红或团队专标', '封闭粉丝渠道', '收货价连续抬高', '普通底货被重新命名'],
        actions: ['把运营标签当自然稀缺', '用单一团队持续收货证明长期需求', '高位跟随专标故事补票'],
        mechanism: '标签和流量可以真实改变短期需求，但溢价高度依赖运营方持续传播、收货和组织接力，退出流动性未必独立存在。',
        riskChain: '专标与渠道造势 → 低价首发 → 集中抬价收货 → 跟风盘进入 → 团队兑现或停止维护 → 买盘骤减',
        counterQuestion: '去掉专标名称、网红流量和核心团队收货，这件商品还有多少独立买家愿意按当前价接？',
        protectiveAction: '把运营溢价与底货价值分开；观察核心团队停手后的成交，不因公开高价收货追入。',
        positiveCounterpart: '识别运营定价、只做能力圈内低位参与',
        sortOrder: 52
      });
      await upsertMarketPattern({
        name: '组合稀缺与圈层定价',
        summary: '首日、满分、顶级号码等真实稀缺条件形成极小交集，价格由少数专业买家的边际报价决定，溢价可能非线性放大。',
        triggers: ['多个稀缺条件同时命中', '普通品与顶级组合价差巨大', '少数专业买家公开高价收货'],
        actions: ['把条件溢价简单相加', '把单个高价报价当普遍市场价', '忽略关键买家退出后的流动性'],
        mechanism: '组合交集可能接近孤品，稀缺性可以真实存在；但市场很薄时，一个边际买家也能定义价格，真实稀缺不自动等于稳定流动性。',
        riskChain: '真实条件交集 → 圈层识别价值 → 集中高价收货 → 报价形成锚点 → 跟风追入 → 核心买家退出后价差扩大',
        counterQuestion: '稀缺条件是否可核验，有几名互不关联的买家，实际成交和退出深度分别是什么？',
        protectiveAction: '同时验证稀缺性、买盘宽度和退出深度；单个收购报价只作观察证据，不直接当稳定估值。',
        positiveCounterpart: '理解组合稀缺，同时尊重薄市场流动性',
        sortOrder: 54
      });

      const findPatternId = async (name: string) => {
        const row = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id LIMIT 1`,
          [name]
        );
        if (!row) throw new Error(`Required behavior pattern is missing: ${name}`);
        return row.id;
      };
      const replaceCasePatterns = async (
        caseId: number,
        links: Array<{ name: string; role: 'primary' | 'secondary' }>
      ) => {
        await dbRun(db, 'DELETE FROM behavior_case_pattern_links WHERE case_id = ?', [caseId]);
        for (const link of links) {
          await dbRun(
            db,
            `INSERT INTO behavior_case_pattern_links
              (case_id, pattern_id, role, note, created_at, updated_at)
             VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [caseId, await findPatternId(link.name), link.role]
          );
        }
      };

      const luckyCaseTitle = '工商25龙：首日+70分+如意王的17倍收购观察';
      const luckyPricingAnalysis = JSON.stringify({
        basePriceLabel: '工商25龙普通卡当前参考价',
        basePrice: 1000,
        observedPriceLabel: '首日+70分+如意王公开收购报价',
        observedPriceLow: 17000,
        observedPriceHigh: 17000,
        priceSignalType: 'bid',
        conditionStack: ['首日', '评级70分', '如意王'],
        buyerBreadth: 'single',
        keyBuyerDependency: 'high',
        exitLiquidity: 'thin',
        verificationNote: '目前确认的是有人公开按17000元收购；尚未确认实际成交、独立买家数量以及核心收货人停止后还能否维持该价格。'
      });
      let luckyCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases
         WHERE is_deleted = 0
           AND (title = ? OR title LIKE '工商25龙：首日+70分+如意王%' OR project_name = '工商25龙银币智能卡')
         ORDER BY id LIMIT 1`,
        [luckyCaseTitle]
      );
      if (!luckyCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES (?, 'self', '本人观察', ?, 'first_hand', '2026-08-22',
                   '纪念币/评级卡', '工商25龙银币智能卡', ?, ?, ?, ?, ?,
                   'mixed', 'ongoing', 'boundary', ?, ?, ?, ?, ?, '', '', ?, ?, ?,
                   0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            luckyCaseTitle,
            '来自本人看到的行业收货信息；17000元是收购报价，不按已成交或普遍市场价记录。评级机构、实际成交和独立买家数量仍待补证。',
            '工商25龙普通卡当前约1000元。此前主要关注普通品、评级和靓号的单独价值，没有把首日、70分和顶级靓号的条件交集作为独立市场持续研究。',
            '可见信息是：普通工商25龙约1000元；一张同时满足“首日+评级70分+如意王”的卡有人按17000元收购，约为普通品的17倍。该组合条件本身苛刻，背后同时存在集中收货和抬价力量。',
            '看见前两个月可能存在低位研究和布局窗口，容易产生后悔，并把当前高价倒推成“当时一定应该买”；公开高价报价也容易制造错失感和价格锚。',
            '前期没有建立复合条件观察清单；当前看到高价收购后不追入，先把基础品、首日、评级、号码、买盘和退出深度分层记录。',
            '案例仍在观察。当前只能确认一个17000元收购报价，不能确认广泛成交和稳定退出；后续需要跟踪独立买家、真实成交及核心买盘停手后的价格。',
            '以后进入小众评级品市场，先建立“底货价值→首日属性→评级分数→号码等级→组合稀缺→买家宽度→退出深度”的观察链；低位只做能力圈内的小参与，价格起飞后不因后悔追高。',
            '吸收专业玩家对首日、满分、顶级号码交集稀缺的识别能力，并提前维护观察样本。',
            '避免把单个高价收购当成稳定市价，避免用现在的17倍报价否定当时信息不足下的谨慎，也避免为了补课在高位追入。',
            '适用于首日、评级、靓号、专属标签等小众收藏品；普通通货和买家广泛的标准品不能照搬。基础品价格只提供底层参照，不直接决定顶级组合价。',
            JSON.stringify([
              '稀缺是真的，不等于价格和流动性都稳定',
              '单个高价收购只能证明一个买盘，不能代表普遍市场价',
              '研究要拆到价值层级和条件交集，起飞后仍不追高'
            ]),
            JSON.stringify({
              capturedBy: 'migration-20260822_001',
              observationType: 'market_bid',
              observedAt: '2026-08-22'
            }),
            luckyPricingAnalysis,
            '首版按观察案例落库。当地普通品和高价收购都存在几十元到更大幅度的市场波动，后续以真实成交补充，不把一次报价固化为估值模型。'
          ]
        );
        luckyCase = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_cases
           WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
          [luckyCaseTitle]
        );
      } else {
        await dbRun(
          db,
          `UPDATE behavior_cases
           SET pricing_analysis_json = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [luckyPricingAnalysis, luckyCase.id]
        );
      }
      if (!luckyCase) throw new Error('ICBC 2025 Longyinbi scarcity case could not be created');
      await replaceCasePatterns(luckyCase.id, [
        { name: '研究与推演停在表层', role: 'primary' },
        { name: '组合稀缺与圈层定价', role: 'secondary' },
        { name: '资金拉盘', role: 'secondary' }
      ]);

      let facaiCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases
         WHERE is_deleted = 0
           AND (title = '发财龙网红专标：真成交≠真承接'
                OR title = '发财龙网红专标：运营制造稀缺，真成交不等于真承接'
                OR project_name = '发财龙（PMG网红专标）')
         ORDER BY id LIMIT 1`
      );
      if (!facaiCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES ('发财龙网红专标：运营制造稀缺，真成交不等于真承接',
                   'self', '本人', ?, 'first_hand', '2026-07-23',
                   '纪念钞', '发财龙（PMG网红专标）', ?, '', '', ?, '',
                   'good', 'ongoing', 'boundary', ?, '', '', '', '[]', '', '', ?,
                   '{}', '', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            '本人参与过首发资格判断，并持续观察网红专标的成交、抬价收货和后续供给。',
            '网红专标通过粉丝渠道、集中收货和持续传播形成短期高溢价。',
            '没有为了粉丝团门槛额外付费入场，价格拉高后也没有追入。',
            '先拆底货价值、运营溢价和核心团队买盘，再判断是否存在独立承接。',
            JSON.stringify({
              capturedBy: 'migration-20260822_001',
              observationType: 'operated_special_label'
            })
          ]
        );
        facaiCase = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_cases
           WHERE project_name = '发财龙（PMG网红专标）' AND is_deleted = 0
           ORDER BY id LIMIT 1`
        );
      }
      if (facaiCase) {
        const facaiPricingAnalysis = JSON.stringify({
          basePriceLabel: '原始发售价',
          basePrice: 670,
          observedPriceLabel: '近期市场拉升区间',
          observedPriceLow: 6000,
          observedPriceHigh: 7000,
          priceSignalType: 'market_reference',
          conditionStack: ['PMG网红专标', '粉丝团渠道', '团队持续抬价收货'],
          buyerBreadth: 'concentrated',
          keyBuyerDependency: 'high',
          exitLiquidity: 'thin',
          verificationNote: '已有真实成交和持续拉升现象，但独立终端需求、后续13000套供给以及核心团队停手后的承接仍待验证。'
        });
        await dbRun(
          db,
          `UPDATE behavior_cases
           SET title = '发财龙网红专标：运营制造稀缺，真成交不等于真承接',
               background = ?, visible_information = ?, pressure_context = ?,
               action_taken = ?, result = ?, action_quality = 'good', outcome_type = 'ongoing',
               evidence_role = 'boundary', self_response = ?, learn_to_keep = ?,
               learn_to_avoid = ?, applicability_boundary = ?, pricing_analysis_json = ?,
               note = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [
            '团队申请PMG网红专标，借助千万级网红的粉丝影响力首轮按低价或市场价销售，再由一部分人持续在市场加价收货，逐级抬高价格并吸引跟风盘。行业里类似玩法还会更换为如意、比特、中华等不同专标名称。',
            '原价约670元，早期数日达到约2600元，近期又被推至约6000-7000元；首发约6000套，后续还有约13000套。成交可以真实存在，但价格形成高度依赖团队运营、粉丝渠道和持续抬价收货。',
            '真实成交、网红光环和连续上涨会让人产生“还有下一棒”的错觉；每个跟随者都容易相信自己不会成为最后接盘的人。',
            '没有为了粉丝团三级资格额外刷礼物入场；行情拉高后也不补票，转而拆解团队如何造势、抬价、吸引跟风，以及后续供给由谁承接。',
            '价格已经继续上冲到约6000-7000元，但后续13000套如何释放、核心团队何时停手、独立买家能否承接仍未完成验证。上涨扩大了案例价值，没有证明高位参与安全。',
            '专标先拆底货价值、运营溢价和核心团队买盘；真成交只证明当下有人换手。没有独立买家宽度和退出深度时，不把运营出来的稀缺价外推，更不在高位补票。',
            '吸收团队在标签、流量、渠道和价格节奏上的运营能力，同时学会识别谁在创造需求、谁在维持报价。',
            '避免把专标名称当成自然稀缺，避免因为真实成交和继续上涨就认为后续一定有人接盘。',
            '适用于网红专标、圈层专标和运营型小众收藏品；不用于否定首日、满分、顶级号码等可核验的真实组合稀缺，两类案例必须分开分析。',
            facaiPricingAnalysis,
            '后续重点验证：核心团队停止抬价后是否仍有独立买家，以及约13000套后续供给如何影响成交和价格。',
            facaiCase.id
          ]
        );
        await replaceCasePatterns(facaiCase.id, [
          { name: '主动放弃与纪律优先', role: 'primary' },
          { name: '运营制造稀缺', role: 'secondary' },
          { name: '资金拉盘', role: 'secondary' }
        ]);
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-icbc-2025-scarcity-20260822', CURRENT_TIMESTAMP,
                   '人因案例库', 'create', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            luckyCaseTitle,
            JSON.stringify({
              priceSignalType: 'bid',
              basePrice: 1000,
              observedPrice: 17000,
              primaryPattern: '研究与推演停在表层'
            }),
            String(luckyCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20260825_001_refine_icbc_lucky_number_circle_pricing_case',
    name: 'Refine ICBC lucky-number case with circle-specific pricing boundary',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      const caseTitle = '工商25龙：首日+70分+如意王的17倍收购观察';
      const behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_cases
         WHERE title = ? AND is_deleted = 0
         ORDER BY id LIMIT 1`,
        [caseTitle]
      );
      if (!behaviorCase) {
        throw new Error('ICBC 2025 lucky-number circle-pricing case is missing');
      }

      const circlePattern = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_patterns
         WHERE axis = 'market'
           AND name = '组合稀缺与圈层定价'
           AND is_deleted = 0
         ORDER BY id LIMIT 1`
      );
      if (!circlePattern) {
        throw new Error('Circle-specific collectible pricing pattern is missing');
      }

      await dbRun(
        db,
        `UPDATE behavior_patterns
         SET summary = ?,
             trigger_phrases_json = ?,
             observable_actions_json = ?,
             mechanism = ?,
             risk_chain = ?,
             counter_question = ?,
             protective_action = ?,
             positive_counterpart = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          '基础稀缺条件只提供入场券，真正放大价格的是特定号码被固定玩家圈层认可并持续收货；同条件下非圈层目标号码可能低很多。',
          JSON.stringify([
            '龙头、首日、70分和靓号等条件同时命中',
            '特定号码被固定圈层反复收货',
            '同等级不同号码价格差距巨大',
            '圈内报价显著高于圈外成交'
          ]),
          JSON.stringify([
            '把所有靓号视为同一等级',
            '把圈内目标号报价外推为普遍市价',
            '圈外人在价格抬高后追入',
            '按稀缺倍数而不是买家宽度决定仓位'
          ]),
          '龙头、首日、满分和靓号提供可核验的基础稀缺，特定玩家圈层决定真正追逐的号码与边际报价。额外溢价依赖圈层共识和持续承接，并非所有靓号共享；圈层停止收货后，价格可能回落到普通70分或普通靓号价格带。',
          '基础条件稀缺 → 特定圈层锁定目标号码 → 提前埋伏并持续收货 → 圈内报价抬高 → 圈外跟价追入 → 圈层停收 → 高位买家退出困难',
          '这个号码是否是圈层长期认可的目标号？有多少互不关联的真实买家？去掉核心圈层收货后，同条件非目标号码实际成交多少？',
          '圈外只允许前期低价、小量埋伏，把它当研究性参与权；高位不追。只有圈层偏好、真实成交和退出对象同时明确时，才承认额外溢价，仓位按买家宽度而不是稀缺倍数控制。',
          '提前识别圈层目标号、小量研究性埋伏、先确认退出对象',
          circlePattern.id
        ]
      );

      const pricingAnalysis = JSON.stringify({
        basePriceLabel: '工商25龙普通卡当前参考价',
        basePrice: 1000,
        observedPriceLabel: '首日+70分+圈层目标号“如意王”收购报价',
        observedPriceLow: 17000,
        observedPriceHigh: 17000,
        priceSignalType: 'bid',
        conditionStack: ['龙头', '首日', '评级70分', '圈层目标号：如意王'],
        buyerBreadth: 'concentrated',
        keyBuyerDependency: 'high',
        exitLiquidity: 'thin',
        verificationNote: '已确认有一批玩家专门交易特定靓号，17000元是圈层目标号“如意王”的收购报价；同样龙头、70分和靓号条件下，非圈层目标号码价格低很多。仍需继续验证独立买家数量、真实成交以及圈层停止收货后的退出价格。'
      });

      await dbRun(
        db,
        `UPDATE behavior_cases
         SET source_note = ?,
             background = ?,
             visible_information = ?,
             pressure_context = ?,
             action_taken = ?,
             result = ?,
             self_response = ?,
             learn_to_keep = ?,
             learn_to_avoid = ?,
             applicability_boundary = ?,
             linked_rule_refs_json = ?,
             pricing_analysis_json = ?,
             note = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          '来自本人持续观察的行业收货信息。17000元是特定圈层目标号的收购报价，不按普遍市场价记录；同条件非目标靓号价格明显更低，实际成交与圈层停收后的退出深度仍待持续验证。',
          '工商25龙是龙银币智能卡龙头，普通卡当前约1000元。首日、70分和靓号是基础稀缺条件，但后续确认同样条件下不同号码价格差异巨大；此前没有识别“特定号码玩家圈层”这一层定价结构。',
          '可见信息是：工商25龙普通卡约1000元；一张同时满足“龙头+首日+评级70分+如意王”的卡有人按17000元收购。行业里有一批玩家专门交易特定靓号，收货和定价集中在他们认可的号码；同样是龙头、70分和靓号，但不是圈层目标号，价格会低很多。',
          '看见17倍报价和此前可能存在的低位窗口，容易产生错失感，并把“龙头+首日+70分+靓号”误记成机械翻倍公式；连续抬价还会诱使圈外参与者相信自己不会接最后一棒。',
          '前期没有建立圈层目标号观察清单；当前不追入，改为拆分记录底货、首日、评级、普通靓号、圈层目标号、买家宽度和退出深度。以后圈外只考虑前期低价、小量研究性埋伏。',
          '案例仍在观察。17000元报价证明特定圈层愿意为目标号给出高价，不证明所有靓号都有同等价值，也不证明高位存在稳定退出；圈层承接停止后，额外溢价可能迅速收缩。',
          '以后按“底货价值→首日属性→评级分数→号码等级→是否圈层目标号→买家宽度→退出深度”逐层判断。目标号与非目标号必须建立对照样本，圈外高位不追。',
          '学习识别固定玩家圈层真正认可的号码、收货节奏和退出对象；前期低价时只用小仓收集研究样本。',
          '避免把龙头+首日+70分+靓号当成翻倍公式，避免把圈内目标号报价外推到所有靓号，更不在圈层抬价后以大仓追入。',
          '适用于首日、评级、号码等条件共同定价的小众收藏品。只有特定号码偏好、圈层买家和真实退出路径可以核验时，才承认圈层溢价；普通靓号、标准品和买家广泛的通货不能照搬。',
          JSON.stringify([
            '龙头+首日+70分+靓号只是稀缺入场券，不是翻倍公式',
            '特定圈层认可、持续收货和真实成交同时成立，才承认额外溢价',
            '圈外只做前期低价小量埋伏；高位不追，仓位按买家宽度控制',
            '圈层停收后，价格可能回落到普通70分或普通靓号价格带'
          ]),
          pricingAnalysis,
          '2026-08-25校准：将案例从泛化的“组合条件自动放大”修正为“特定号码圈层定价”。后续重点对照目标号与非目标号成交，并观察核心圈层停收后的真实退出价格。',
          behaviorCase.id
        ]
      );

      const existingCircleLink = await dbGet<{ case_id: number }>(
        db,
        `SELECT case_id
         FROM behavior_case_pattern_links
         WHERE case_id = ? AND pattern_id = ?`,
        [behaviorCase.id, circlePattern.id]
      );
      if (existingCircleLink) {
        await dbRun(
          db,
          `UPDATE behavior_case_pattern_links
           SET role = 'secondary', note = ?, updated_at = CURRENT_TIMESTAMP
           WHERE case_id = ? AND pattern_id = ?`,
          [
            '核心市场结构：额外溢价来自特定号码玩家圈层，不适用于所有靓号。',
            behaviorCase.id,
            circlePattern.id
          ]
        );
      } else {
        await dbRun(
          db,
          `INSERT INTO behavior_case_pattern_links
            (case_id, pattern_id, role, note, created_at, updated_at)
           VALUES (?, ?, 'secondary', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            behaviorCase.id,
            circlePattern.id,
            '核心市场结构：额外溢价来自特定号码玩家圈层，不适用于所有靓号。'
          ]
        );
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-icbc-2025-circle-pricing-20260825', CURRENT_TIMESTAMP,
                   '人因案例库', 'update', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            caseTitle,
            JSON.stringify({
              correction: '特定号码圈层定价，不外推为所有靓号的稳定溢价',
              priceSignalType: 'bid',
              observedPrice: 17000,
              buyerBreadth: 'concentrated',
              marketPattern: '组合稀缺与圈层定价'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20260831_001_add_event_transmission_analysis',
    name: 'Add structured transmission analysis to event records',
    run: async db => {
      await ensureMigrationColumn(db, 'event_records', 'transmission_analysis_json', 'TEXT');
    }
  },
  {
    id: '20260831_002_seed_android_event_transmission',
    name: 'Connect Android supply-chain event to existing reviews and evidence',
    run: async db => {
      if (!(await migrationTableExists(db, 'event_records'))) return;

      const event = await dbGet<{ id: number; transmission_analysis_json?: string | null }>(
        db,
        `SELECT id, transmission_analysis_json
         FROM event_records
         WHERE title = 'AI需求推动存储价格上涨并向整机传导'
           AND COALESCE(is_deleted, 0) = 0
         ORDER BY id LIMIT 1`
      );
      if (!event || String(event.transmission_analysis_json || '').trim()) return;

      const missedReview = await dbGet<{ id: number; title: string }>(
        db,
        `SELECT id, title
         FROM missed_projects
         WHERE COALESCE(is_deleted, 0) = 0
           AND (title = '安卓机器：产业链推演只走一半，起飞后不追'
             OR project_name = '安卓机器/消费级存储与整机')
         ORDER BY id LIMIT 1`
      );
      const behaviorCase = missedReview
        ? await dbGet<{ id: number; title: string }>(
            db,
            `SELECT id, title
             FROM behavior_cases
             WHERE is_deleted = 0
               AND source_type = 'missed_project'
               AND source_id = ?
             ORDER BY id LIMIT 1`,
            [String(missedReview.id)]
          )
        : undefined;
      const rule = await dbGet<{ id: number; title: string }>(
        db,
        `SELECT id, title
         FROM rule_experiences
         WHERE COALESCE(is_deleted, 0) = 0
           AND title = '大趋势要继续推演产能挤占和二三阶供需变化'
         ORDER BY id LIMIT 1`
      );

      const evidenceReferences = [
        missedReview ? {
          sourceType: 'missed_project',
          sourceId: String(missedReview.id),
          title: missedReview.title,
          path: `/review/missed?recordId=${missedReview.id}`,
          relation: '原始复盘'
        } : null,
        missedReview && behaviorCase ? {
          sourceType: 'behavior_case',
          sourceId: String(behaviorCase.id),
          title: behaviorCase.title,
          path: `/review/human-cases?view=cases&sourceType=missed_project&sourceId=${missedReview.id}&mode=distill`,
          relation: '提炼案例'
        } : null,
        rule ? {
          sourceType: 'rule_experience',
          sourceId: String(rule.id),
          title: rule.title,
          path: `/review/rule?recordId=${rule.id}`,
          relation: '沉淀规则'
        } : null
      ].filter(Boolean);

      const transmissionAnalysis = {
        status: 'partially_verified',
        directImpact: 'AI资本开支扩张，HBM、服务器级DRAM和NAND等高利润需求增加。',
        secondOrderImpact: '存储厂商把更多产能和资本开支转向高利润产品，消费级DRAM和NAND的供给弹性可能下降。',
        thirdOrderImpact: '内存、SSD的成本和库存变化继续向安卓手机、PC、游戏机等整机及二级市场价格传导。',
        changedLink: '消费级存储零部件和部分安卓终端已经出现价格上涨或价格支撑。',
        pendingRepricingLink: '具体安卓SKU、PC和游戏机是否继续传导，仍需按商品价格、库存与回收价分别确认。',
        expectedLag: '零部件、渠道库存和整机逐级传导，时滞不固定。',
        validationIndicators: '消费级DRAM/NAND现货价；内存和SSD渠道价；厂商产能配置；安卓手机、PC、游戏机库存、成交价和回收价。',
        counterEvidence: '消费级供给恢复、库存集中释放，或终端变化主要由汇率、官方调价、型号切换、关税、补贴和渠道炒作解释。',
        reviewDate: '',
        validationNote: '已有存储零部件和部分终端价格变化作为阶段证据；安卓机器案例说明前期推演不足会踏空，但每个终端的真实因果仍需逐项验证。',
        targets: [],
        evidenceReferences
      };

      await dbRun(
        db,
        `UPDATE event_records
         SET transmission_analysis_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND (transmission_analysis_json IS NULL OR TRIM(transmission_analysis_json) = '')`,
        [JSON.stringify(transmissionAnalysis), event.id]
      );
    }
  },
  {
    id: '20260903_001_seed_fuyao_trading_survival_case',
    name: 'Add Fuyao trading survival and discipline rebuilding case',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      const title = '扶摇聊交易：从反复爆仓到“先不死”的账户重建';
      let behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_cases
         WHERE title = ? AND is_deleted = 0
         ORDER BY id
         LIMIT 1`,
        [title]
      );

      if (!behaviorCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES (?, 'public', ?, ?, 'unconfirmed', NULL,
                   '杠杆交易（期货/外汇未确认）', '账户爆仓与纪律重建', ?, ?, ?,
                   ?, ?, 'mixed', 'mixed', 'boundary',
                   ?, ?, ?, ?, ?, '', '', ?, '{}', ?, 0,
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            '扶摇聊交易',
            '抖音平台本人公开口述，由用户转述。原视频链接尚未保存；具体交易品种、时间线、金额和后续账户结果均未独立核验。',
            '其自述从约100美元的小账户起步，曾做到接近1万美元。早期盈利强化了暴富想象，随后不断放大仓位和杠杆；具体交易载体可能是期货或外汇，目前未确认。',
            '账户曾从约100美元快速增长到接近1万美元；随着仓位和情绪同步放大，交易从小额试错变成重仓梭哈。爆仓后没有先缩减风险，而是试图用更重的下一笔把亏损翻回来。',
            '连续盈利带来自我证明和暴富幻想；爆仓后的回本冲动、债务压力和绝望又激活赌性。后来他从激进摆向过度防守，不敢承受正常浮亏，并在出现浮盈时过早离场。',
            '1. 小仓尝到甜头后逐步放大仓位，转向高杠杆、重仓和梭哈。\n2. 爆仓后继续加码，亏损越大下一次仓位越重，并开始借钱交易。\n3. 账户只剩约100美元时制定重建计划：不再乱做，只做系统内机会；每笔最多亏3美元；每天最多3单；严格执行止损。\n4. 账户做到约170美元后逐步恢复信心；即使连续亏损10次，仍按规则运行，不再用恐惧或加仓翻本回应。\n5. 后续从姐姐处借入2万元人民币扩大资金，据其自述账户后来约7000美元并逐步恢复盈利。',
            '前期多次爆仓并最终亏完，据其自述最高负债约47万元人民币。重建阶段，约100美元先做到170美元，后续账户据称达到约7000美元并慢慢恢复盈利。真正发生改变的不是交易载体，而是从“靠一把翻身”转向“先不死、让规则重复”。以上金额与结果均待独立核验。',
            '如果换成我，不把任何一次盈利当作扩大赌注的许可证。参与前先确定单次最大损失、每日次数、总仓位和停止条件，只做体系内机会；连续亏损时减频复盘，不加码翻本；连续盈利时也不突破仓位边界。借款不用于高杠杆交易，现金流与生存权优先。',
            '吸收他后期的账户重建能力：承认原来的方式失败，把目标从暴富改成存活；严格止损、限制交易次数、只做系统内机会；连续亏损仍不激活赌性，并先用小账户验证过程。',
            '避免把小样本盈利当成能力证明；避免亏损后加倍下注、借钱翻本和重仓梭哈；也避免从激进直接摆到畏首畏尾，用恐惧代替规则。',
            '适用于所有带杠杆、保证金或可快速放大仓位的交易，也可迁移到库存生意和普通投资中的重仓、负债决策。案例不能证明其交易策略本身有效，后期借钱扩大账户也不是可复制的正面动作；可复制的是损失边界和纪律，不是借款或仓位规模。',
            JSON.stringify([
              '先不死，保住本金',
              '单次损失必须事先限定并可承受',
              '只做交易系统内的机会',
              '亏损后禁止加码翻本',
              '连续盈利不得突破仓位边界'
            ]),
            JSON.stringify({
              capturedBy: 'migration-20260903_001',
              sourcePlatform: '抖音',
              sourceAccount: '扶摇聊交易',
              sourceEvidence: 'user_relay_of_public_self_report',
              capturedAt: '2026-09-03',
              verificationStatus: 'unconfirmed'
            }),
            '核心不是期货或外汇，而是账户从赌性驱动转向生存优先的过程。其“先不死，保住本金”和“从1到10、从10到100没有想象中差距那么大”只记录为本人总结，不作为收益承诺。'
          ]
        );
        behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_cases
           WHERE title = ? AND is_deleted = 0
           ORDER BY id
           LIMIT 1`,
          [title]
        );
      }

      if (!behaviorCase) {
        throw new Error('Fuyao trading survival case could not be created');
      }

      const patternLinks = [
        { name: '过度下注', role: 'primary' },
        { name: '连续盈利后的自信膨胀', role: 'secondary' },
        { name: '恐惧与过度防守', role: 'secondary' }
      ];
      for (const link of patternLinks) {
        const pattern = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id
           LIMIT 1`,
          [link.name]
        );
        if (!pattern) {
          throw new Error(`Required behavior pattern is missing: ${link.name}`);
        }
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_case_pattern_links
            (case_id, pattern_id, role, note, created_at, updated_at)
           VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [behaviorCase.id, pattern.id, link.role]
        );
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-fuyao-trading-survival-20260903', CURRENT_TIMESTAMP,
                   '人因案例库', 'create', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              originType: 'public',
              evidenceLevel: 'unconfirmed',
              actionQuality: 'mixed',
              outcomeType: 'mixed',
              primaryPattern: '过度下注'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20260903_002_seed_creator_audience_pressure_exit_case',
    name: 'Add creator audience pressure and failed exit discipline case',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      await dbRun(
        db,
        `INSERT OR IGNORE INTO behavior_patterns
          (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
           mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
           maturity, status, sort_order, note, is_deleted, created_at, updated_at)
         VALUES ('外部评价绑架决策', 'human', 'human_bias', ?, ?, ?, ?, ?, ?, ?, ?,
                 'candidate', 'active', 170, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          '因为担心粉丝、群体、合作方或旁观者评价，放弃原本符合自身风险边界的决策。',
          JSON.stringify(['粉丝会骂', '已经公开看多', '现在走显得没格局', '别人会怎么看']),
          JSON.stringify(['该退出时拖延', '为维持人设继续持有', '让他人情绪替代自己的计划']),
          '公开表达、身份一致性和声誉压力会提高退出的心理成本，但围观者并不承担账户回撤、债务和机会成本。',
          '产生退出判断 → 担心外部评价 → 放弃或推迟执行 → 行情反转 → 浮盈大幅回撤 → 用结果继续强化心理压力',
          '这些评价我的人，会替我承担回撤、债务和错失下一次机会的成本吗？',
          '公开观点与个人仓位分开；交易只服从事前退出条件，触发后分批执行，不把人设一致性当作持有理由。',
          '独立决策、按计划分批退出',
          '这是影响动作的心理机制，不等于所有公开分享者都应忽略对受众的说明责任。'
        ]
      );

      const title = '小张小张吃饭用缸：粉丝评价绑架退出，盈利仍大幅回撤';
      let behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_cases
         WHERE title = ? AND is_deleted = 0
         ORDER BY id
         LIMIT 1`,
        [title]
      );

      if (!behaviorCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES (?, 'public', ?, ?, 'unconfirmed', NULL,
                   '科技ETF（具体品种未确认）', '科技局部牛市高位未兑现', ?, ?, ?,
                   ?, ?, 'flawed', 'profit', 'negative',
                   ?, ?, ?, ?, ?, '', '', ?, '{}', ?, 0,
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            '小张小张吃饭用缸',
            '自媒体博主公开经历，由用户转述，未保存原视频或原帖链接。具体ETF、交易流水、500万元本金、1900万元阶段高点和回撤幅度均未独立核验。',
            '据转述，其以约500万元本金提前布局科技类ETF，随后赶上科技局部牛市。传播口径为阶段最高约1900万元，但该数字究竟指账户总额还是累计盈利尚不明确。',
            '可以确认的叙事链是：提前入场后获得大幅浮盈；阶段高位本人已经产生退出想法；因为担心自己作为较大博主卖出后被粉丝指责，最终没有执行；7月科技板块大跌后账户出现明显回撤，但总体仍处于盈利。具体持仓、成交和净值曲线不可得。',
            '公开看多形成的人设一致性、对粉丝评价的担忧，以及“我先走会不会被骂”的责任压力，让本来属于账户风控的退出动作变成了舆论选择。',
            '1. 用较大本金提前布局科技类ETF，并在局部牛市中持续持有。\n2. 账户出现大幅浮盈后曾想退出，但没有按自己的风险判断分批兑现。\n3. 不退出的关键理由不是市场结构，而是担心自己先走后遭到粉丝指责。\n4. 7月科技板块大跌后，账户大幅回撤，但据转述最终仍保持总体盈利。',
            '虽然结果仍是盈利，但阶段浮盈发生了显著回撤。这个结果不能证明最高点能够提前判断，却说明一旦把退出权交给粉丝评价，正确的早期布局也可能失去主动兑现窗口。',
            '如果换成我，末端加速、赔率明显恶化或体系退出条件出现时就分批兑现。我只对自己的本金、现金流和风险边界负责；后面继续上涨就接受卖飞，粉丝是否指责也不能替代退出纪律。',
            '吸收他提前识别科技机会、敢于在行情启动前布局，并能持有到趋势明显扩张的能力。公开分享可以保持诚实，但观点、仓位和退出节奏必须允许动态变化。',
            '避免为了维持人设或取悦粉丝放弃退出；避免把“总体仍盈利”当成动作正确的证明；也避免用7月下跌事后倒推阶段最高点一定可精确卖出。',
            '适用于公开荐股、社群喊单、带货、合伙决策及任何“别人怎么看”开始影响仓位的场景。若涉及代客、跟单或法定受托责任，应另按相应义务处理。本案例只讨论自有账户的决策边界，金额和收益真实性不作为模式成立的前提。',
            JSON.stringify([
              '公开表达不能替代退出纪律',
              '末端加速分批兑现，接受卖飞',
              '别人不承担我的回撤，不能替我决定仓位'
            ]),
            JSON.stringify({
              capturedBy: 'migration-20260903_002',
              sourcePlatform: '自媒体平台（具体入口未保存）',
              sourceAccount: '小张小张吃饭用缸',
              sourceEvidence: 'user_relay_of_public_self_report',
              capturedAt: '2026-09-03',
              verificationStatus: 'unconfirmed'
            }),
            '核心不是科技ETF最终涨跌，而是本人已有退出判断时，是否仍能把自己的资金安全放在外部评价之前。500万元、1900万元和回撤幅度均保留为待核验口述数据。'
          ]
        );
        behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_cases
           WHERE title = ? AND is_deleted = 0
           ORDER BY id
           LIMIT 1`,
          [title]
        );
      }

      if (!behaviorCase) {
        throw new Error('Creator audience pressure exit case could not be created');
      }

      const patternLinks = [
        { name: '没有退出机制', role: 'primary' },
        { name: '外部评价绑架决策', role: 'secondary' },
        { name: '暴涨后崩跌', role: 'secondary' }
      ];
      for (const link of patternLinks) {
        const pattern = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id
           LIMIT 1`,
          [link.name]
        );
        if (!pattern) {
          throw new Error(`Required behavior pattern is missing: ${link.name}`);
        }
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_case_pattern_links
            (case_id, pattern_id, role, note, created_at, updated_at)
           VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [behaviorCase.id, pattern.id, link.role]
        );
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-creator-audience-pressure-20260903', CURRENT_TIMESTAMP,
                   '人因案例库', 'create', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              originType: 'public',
              evidenceLevel: 'unconfirmed',
              actionQuality: 'flawed',
              outcomeType: 'profit',
              primaryPattern: '没有退出机制',
              secondaryMechanism: '外部评价绑架决策'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20260903_003_seed_li_yien_long_term_narrative_boundary_case',
    name: 'Add Li Yien long-term thesis and late-entry risk boundary case',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      await dbRun(
        db,
        `INSERT OR IGNORE INTO behavior_patterns
          (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
           mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
           maturity, status, sort_order, note, is_deleted, created_at, updated_at)
         VALUES ('长期叙事替代入场与风控', 'human', 'human_bias', ?, ?, ?, ?, ?, ?, ?, ?,
                 'candidate', 'active', 180, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          '把长期方向可能正确，误当成任何价格都能参与、任何仓位都能承受且所有人都该继续持有的理由。',
          JSON.stringify(['时间会证明', '拿着别动', '长期一定没问题', '跌了只是洗盘']),
          JSON.stringify(['高位补票后照搬低位持有逻辑', '不区分成本和仓位', '用产业逻辑覆盖回撤与退出边界']),
          '长期产业逻辑无法直接回答当前赔率；低位布局者与高位跟随者的成本、现金流、期限和最大回撤承受力完全不同。',
          '长期故事成立 → 价格上涨形成权威口号 → 后期追入 → 回撤时继续用长期逻辑解释 → 风险承受能力先于逻辑兑现耗尽',
          '如果我今天没有仓位，还会按当前价格、当前仓位重新买入，并能承受同样深度和时长的回撤吗？',
          '把方向、价格、仓位和期限分开判断；未经自身体系确认只进入观察层，长期看好不能取消入场和退出纪律。',
          '长期逻辑与当下赔率分开',
          '该模式不否定长期持有本身，只否定脱离成本、仓位和承受力后机械复制“拿着不动”。'
        ]
      );

      const title = '李一恩“拿着别动”：长期逻辑不能替代入场与风控';
      let behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_cases
         WHERE title = ? AND is_deleted = 0
         ORDER BY id
         LIMIT 1`,
        [title]
      );

      if (!behaviorCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES (?, 'public', ?, ?, 'second_hand', '2026-07-01',
                   '科技ETF/光模块与算力', '长期逻辑与高位跟随风险', ?, ?, ?,
                   ?, ?, 'mixed', 'ongoing', 'boundary',
                   ?, ?, ?, ?, ?, '', '', ?, '{}', ?, 0,
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            '李一恩',
            '公开表述已有出处：2026-06-26、06-29抖音内容及2026-07-01直播转录均出现“拿着别动/时间会证明光模块和算力”；同一份07-01转录也明确提示位置已高、不要追。后期跟随者高位被套来自用户观察，未取得账户级证据。',
            '李一恩长期看好光模块与算力，并把“拿着别动，时间会证明光模块和算力”形成了高度传播的表达。该判断可能适合较早完成研究、低位布局且能承受波动的人，但不能自动转化为任何时点的参与许可。',
            '公开资料能核到两组同时存在的信息：一是反复强调光模块与算力的长期逻辑和持有；二是明确表示当时位置已经较高、上涨后不要追。2026-08-14相关回放摘要也区分了“有仓位持有”和“没仓位不急于追高”。用户观察到部分后期高位跟随者在7月科技回撤后被套，但具体人数、成本和亏损未独立核验。',
            '一句容易传播的长期口号，会压缩掉入场时间、成本、仓位、期限和回撤承受力。后期参与者既怕错过，也容易借用早期布局者的信念给自己的高位买入寻找安全感。',
            '1. 早期研究和布局者按长期产业逻辑持有光模块与算力方向。\n2. 公开传播中，“拿着别动，时间会证明”逐渐成为最醒目的记忆点。\n3. 部分后期参与者据用户观察在高位追入，并在回撤后继续套用长期持有口径。\n4. 完整公开内容其实也包含“位置已高、不要追”等边界，但这些限制条件不如口号容易传播。',
            '长期产业判断目前不能仅凭一次回撤判定对错，案例仍在观察。可以确认的是：同一句“拿着别动”，对低成本、轻仓、长期资金和高位、重仓、短期资金不是同一个动作；高位跟随者即使最终等到反转，也可能先被现金流、情绪和回撤承受力淘汰。',
            '如果是我，长期方向只决定是否进入研究和观察，不直接决定现在买不买。末端加速后不追；需要参与时按自身体系等待、分批并限定仓位。已经持有也按自己的成本、现金流和退出规则处理，不机械复制任何人的“拿着别动”。',
            '吸收其对光模块、算力产业趋势的长期研究视角，也保留低频持有、避免追涨杀跌的价值；尤其要保留其完整表述中“位置高、不要追”的限制条件。',
            '避免只记住一句传播性最强的口号；避免把别人的低位成本和长期资金条件移植到自己的高位买入；避免用“未来可能正确”掩盖当前盈亏比和仓位不合适。',
            '适用于科技成长、贵金属、主题基金及所有长期逻辑很强但短期波动巨大的资产。该案例不评价光模块与算力最终方向，也不把7月回撤当成长逻辑失效；公开内容存在明确的不追高提醒，因此不能把后期所有追高损失简单归责于博主。跟随者实际盈亏仍待验证。',
            JSON.stringify([
              '长期方向、入场价格、仓位和持有期限必须分开判断',
              '低位布局者的持有逻辑不能直接移植给高位追入者',
              '外部观点只进观察层，最终动作服从自己的体系'
            ]),
            JSON.stringify({
              capturedBy: 'migration-20260903_003',
              sourcePlatform: '抖音/B站公开转录',
              sourceAccount: '李一恩',
              capturedAt: '2026-09-03',
              verificationStatus: 'partially_documented',
              documentedClaims: [
                '反复表达拿着别动、时间会证明光模块和算力',
                '同时明确提醒位置已高、不要追'
              ],
              unverifiedClaims: [
                '后期高位跟随者的具体成本、数量和账户亏损'
              ],
              references: [
                'https://www.douyin.com/video/7655558755681483173',
                'https://www.douyin.com/video/7656676101032694651',
                'https://www.bilibili.com/opus/1219986882081849350',
                'https://www.bilibili.com/video/BV1F4gK6LELK/'
              ]
            }),
            '这是一条“同一长期判断在不同成本和承受力下含义不同”的边界案例。保留完整上下文，不把口号单独截出来定罪，也不因长期逻辑可能成立就给高位追入开绿灯。'
          ]
        );
        behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_cases
           WHERE title = ? AND is_deleted = 0
           ORDER BY id
           LIMIT 1`,
          [title]
        );
      }

      if (!behaviorCase) {
        throw new Error('Li Yien long-term narrative boundary case could not be created');
      }

      const patternLinks = [
        { name: '追高', role: 'primary' },
        { name: 'FOMO（错失焦虑）', role: 'secondary' },
        { name: '长期叙事替代入场与风控', role: 'secondary' }
      ];
      for (const link of patternLinks) {
        const pattern = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id
           LIMIT 1`,
          [link.name]
        );
        if (!pattern) {
          throw new Error(`Required behavior pattern is missing: ${link.name}`);
        }
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_case_pattern_links
            (case_id, pattern_id, role, note, created_at, updated_at)
           VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [behaviorCase.id, pattern.id, link.role]
        );
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-li-yien-long-term-boundary-20260903', CURRENT_TIMESTAMP,
                   '人因案例库', 'create', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              originType: 'public',
              evidenceLevel: 'second_hand',
              actionQuality: 'mixed',
              outcomeType: 'ongoing',
              primaryPattern: '追高',
              boundary: '公开内容同时包含长期持有与不要追高'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20260904_001_seed_ps5_price_repricing_v01_market_case',
    name: 'Freeze PS5 price repricing ongoing market case V0.1',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'market_reviews'))) return;

      const title = '2026 PS5 系列价格重估 / PS5 Pro异常加速（进行中 V0.1）';
      let marketReview = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM market_reviews
         WHERE title = ? AND is_deleted = 0
         ORDER BY id
         LIMIT 1`,
        [title]
      );

      if (!marketReview) {
        await dbRun(
          db,
          `INSERT INTO market_reviews
            (title, track, project_name, review_date, market_type_preset,
             market_type_custom, summary_conclusion, short_lesson, background,
             market_start, market_evolution, key_turning_points, later_outcome,
             exposed_problem, extracted_lesson, note, is_deleted, created_at, updated_at)
           VALUES (?, '游戏机', 'PS5系列 / PS5 Pro', '2026-09-04', '自定义', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                   0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            '趋势强 / 基本面存在支撑 / 疑似末端加速',
            '截至2026-09-04，PS5系列处于价格中枢明显抬升阶段，PS5 Pro斜率尤其陡。当前只定义为“趋势强、基本面存在支撑、疑似末端加速”；不预测顶部，也没有参与计划。',
            '价格高并不证明马上下跌，但当前风险收益结构已经不适合追货。',
            '一、现象\n\n2026年3月至9月，国内PS5系列二手档口回收价整体明显上涨。PS5 Slim多数版本较3月低位上涨约20%～40%；本地档口记录中，PS5 Pro日版数字版由约4800元升至9000元，港版数字版由约5300元升至9300元，出现明显斜率加速。\n\n同期Switch OLED国内价格总体横盘偏弱，NS2港版单机原盒约在3230～3365元窄幅波动，明显弱于PS5，说明不能简单用“整个游戏硬件行业共同涨价”解释。',
            '二、当前推测的传导链\n\nAI/数据中心推动存储需求及资源重新配置\n→ 消费级存储及相关BOM成本压力\n→ Sony自身成本压力\n→ 官方全球调价\n→ PS5整体价格中枢抬升\n→ 部分型号供应与需求错配\n→ 官方价格与二级市场价格倒挂\n→ 消费者、渠道、套利资金共同抢货\n→ 补货快速售罄\n→ 流通库存进一步下降\n→ 二级市场继续抬价。\n\nPS5 Pro在上述共同因素之外，可能额外叠加高性能版本需求、GTA 6预期、严重缺货、惜售及套利正反馈，因此涨幅显著超过普通PS5。以上均为截至冻结日的待验证推测，不作为已确认因果。',
            '三、控制组\n\nSwitch OLED国内半年总体横盘偏弱；NS2港版单机原盒约在3230～3365元窄幅波动。日本Switch 2回收价格虽可能有温和上涨，但明显弱于日本PS5 Slim和PS5 Pro。\n\n因此目前暂不支持“单纯存储涨价导致所有游戏机普涨”的解释，PlayStation自身的定价、供应和需求因素权重更高。\n\n四、当前风险状态\n\nPS5 Pro国内档口价格已出现明显斜率加速，当前定义为：\n\n趋势强 / 基本面存在支撑 / 疑似末端加速 / 不预测顶部 / 无参与计划。\n\n价格高并不证明马上下跌，但当前风险收益结构已经不适合追货。',
            '五、待验证假设\n\n当前尚未确认供应拐点，后续只按新出现的日期和证据追加：\n\n1. Sony持续补货后，官方渠道能否从“秒空”变成持续库存；\n2. 日本買取价格是否率先停止创新高；\n3. 国内档口是否随后停止提价、开始降价或限收；\n4. Pro回落是否领先或滞后于Slim；\n5. 官方价与二级市场价差缩窄后，套利需求是否快速退出；\n6. 如果供应恢复，价格最终回到什么新中枢；\n7. 本轮存储成本、官方调价、真实消费需求和套利资金各自贡献到底有多大。',
            '六、当前不能下的结论\n\n本案例仍在进行中，V0.1不写结局：\n\n1. 不确认9000元附近为顶部；\n2. 不确认后续一定暴跌；\n3. 不确认存储涨价是唯一主因；\n4. 不确认GTA 6是主要原因；\n5. 不把官方偶发补货等同于供应恢复。',
            '当前无法拆清存储成本、Sony官方调价、真实消费需求、GTA 6预期、渠道惜售和套利资金各自贡献。所有传导关系都停留在待验证层，不用结果倒推原因，也不拿单次补货或单日价格变化宣布拐点。',
            '七、案例价值\n\n用于研究标准化工业品在“成本变化—厂商调价—供需错配—官方/市场价格倒挂—套利资金进入—价格加速—厂商补产—套利退出—价格修复”过程中的完整价格行为。\n\nV0.1保存的是2026-09-04当时真实可见的信息集和推理过程，用于以后检验判断是否具有前瞻性，而不是拿未来答案解释过去。该结构以后可复用于硬盘、手机、茅台、纪念币及大宗商品案例。',
            '版本：V0.1\n状态：进行中\n认知冻结日：2026-09-04\n价格数据截止日：2026-09-03\n数据口径：本地游戏机档口回收价；原因链条属于人工推测，尚未完成因果验证。\n\n更新纪律：\n1. 供应拐点或其他关键变化出现后，只新增“2026-XX-XX：第一次关键状态变化”等带日期记录，形成V0.2，不改写V0.1原判断；\n2. 行情彻底结束后再形成V1.0复盘，分别回答“哪些判断对了、哪些判断错了、什么指标最有领先价值”；\n3. 在结局出现前，不补写顶部、暴跌或最终中枢。'
          ]
        );
        marketReview = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM market_reviews
           WHERE title = ? AND is_deleted = 0
           ORDER BY id
           LIMIT 1`,
          [title]
        );
      }

      if (!marketReview) {
        throw new Error('PS5 price repricing ongoing market case V0.1 could not be created');
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-market-review-ps5-repricing-v01-20260904', CURRENT_TIMESTAMP,
                   '行情复盘', 'create', ?, 'success', ?, ?, '/review/market',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              version: 'V0.1',
              status: 'ongoing',
              cognitionFrozenAt: '2026-09-04',
              priceDataThrough: '2026-09-03',
              conclusionPolicy: 'freeze-current-information-without-writing-outcome'
            }),
            String(marketReview.id)
          ]
        );
      }
    }
  },
  {
    id: '20260906_001_refine_gazijie_supply_floor_archive',
    name: 'Refine Gazijie supply pressure floors and anniversary release archive',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'product_archives'))) return;

      const archive = await dbGet<any>(
        db,
        `SELECT id, issue_info, risk_basis, experience_note, pending_questions
         FROM product_archives
         WHERE category_name = '泡泡玛特'
           AND (
             object_name = '嘎子姐'
             OR (object_name = 'Zsiga' AND COALESCE(variant_name, '') IN ('', '向往之处', '嘎子姐'))
           )
           AND COALESCE(is_deleted, 0) = 0
         ORDER BY CASE WHEN object_name = 'Zsiga' THEN 0 ELSE 1 END, id
         LIMIT 1`
      );
      if (!archive) return;

      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      const legacyExperience = '之前也有过门店轮动补货，但不是通货补，当时把价格砸到450以下了。，然后就不咋补货了，零零散散的有补货，后来长时间横盘以后就涨上去了';
      const cleanedExperience = String(archive.experience_note || '')
        .replace(legacyExperience, '')
        .trim();
      const experienceNote = appendOnce(
        cleanedExperience,
        '历史供给压力锚（日期待核）',
        '历史供给压力锚（日期待核）：官方曾连续多日进行阶段性大规模补货，市场价格一度跌到400元出头；具体日期和精确价格没有留存，因此不补造价格记录。这种阶段性大补不等于线上线下持续数月、随处可买的“通货补”。该轮结束后，官方未再出现同等级的大规模补货，只陆续进行过小规模补货；此后价格没有再跌破500元，并随着供给收缩和真实需求一路抬升。'
      );

      await dbRun(
        db,
        `UPDATE product_archives
         SET issue_info = ?,
             risk_basis = ?,
             experience_note = ?,
             pending_questions = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          appendOnce(
            archive.issue_info,
            '阶段性大规模补货和通货补必须分开判断',
            '供给口径补充：阶段性大规模补货和通货补必须分开判断。连续多日集中放量可以短期打开极端压力位，但只有线上线下随处可买并持续至少一个月甚至数月，才属于会改变长期结构的通货补。'
          ),
          appendOnce(
            archive.risk_basis,
            '供给形态决定价格底部的层级',
            '供给形态决定价格底部的层级：400元出头仅是历史上连续多日大规模补货形成的极端压力锚；官方未持续大补后的价格记录显示，500元附近更接近正常供给环境下的观察底部。若未来重新出现同等级连续大补，400元出头的尾部风险会重新打开。'
          ),
          experienceNote,
          appendOnce(
            archive.pending_questions,
            '周年庆线上货的实际规模',
            '当前待确认：周年庆线上货的实际规模、集中卖盘何时消化、后续是否还有新一轮补货、群内约510元收货价能否持续，以及真爱粉和其他买家的真实承接是否足够稳定。'
          ),
          archive.id
        ]
      );

      if (await migrationTableExists(db, 'product_archive_stages')) {
        const stages = [
          {
            name: '连续大规模补货压力底',
            time: '具体日期待核（早于现有完整价格序列）',
            type: '阶段性大规模补货 / 极端供给压力',
            priceStart: null,
            priceHigh: null,
            priceLow: null,
            priceEnd: null,
            summary: '官方曾连续多日进行大规模补货，市场价一度跌到400元出头。具体日期和精确价格未留存；该轮结束后未再出现同等级大补，后续仅有小规模补货，价格此后未再跌破500元并逐步抬升。',
            actionRule: '400元出头只作为极端供给压力锚，不作为日常抄底线。先判断是阶段性集中放量还是持续数月的通货补；若是后者，原有稀缺结构失效，停止参与。',
            evidence: '证据来自用户亲历和市场观察，日期及精确低价待核。系统自2026-03-30起的147条记录最低为508元，可支持“此后未再跌破500元附近”的后半段，但不能反证更早的400元出头低位。',
            sortOrder: 1,
            note: '不向价格历史补写虚构日期或精确价格。'
          },
          {
            name: '2026周年庆线上放货消化',
            time: '2026-08-24至2026-09-05（进行中）',
            type: '线上放货 / 集中到货 / 真实承接观察',
            priceStart: 689,
            priceHigh: 689,
            priceLow: 511,
            priceEnd: 511,
            summary: '周年庆采用线上直接放货，不产生门店自提码。系统记录从8月24日689元回落至9月5日511元，用户观察群内收货价也约为510元，说明当前价格中枢具有市场印证。推测周年庆货源近期集中流入千岛，本轮放量看起来不小，但真爱粉购买形成了真实承接；暂未看到继续补货迹象，后续供给仍未知。',
            actionRule: '当前只定义为正常供给底附近的消化观察，不把511元当作绝对历史底。观察群收价是否撤低、千岛是否继续创新低、集中卖盘是否衰减；若供给停止后承接稳定，再重新评估，若转为连续大补则继续等待。',
            evidence: '价格证据：本地千岛记录2026-08-24为689元、2026-08-28备注周年庆补货并报582元、2026-09-05报511元；市场证据：用户观察群内收货约510元。补货规模和后续安排尚无精确数据。',
            sortOrder: 2,
            note: '线上放货与门店轮动补货分开解释，本阶段不使用自提码作为信号。'
          }
        ];

        for (const stage of stages) {
          const existingStage = await dbGet<{ id: number }>(
            db,
            `SELECT id
             FROM product_archive_stages
             WHERE archive_id = ?
               AND stage_name = ?
               AND COALESCE(is_deleted, 0) = 0
             LIMIT 1`,
            [archive.id, stage.name]
          );
          if (existingStage) continue;
          await dbRun(
            db,
            `INSERT INTO product_archive_stages
              (archive_id, stage_name, time_text, stage_type, price_start, price_high,
               price_low, price_end, stage_summary, action_rule, evidence_note,
               confidence, sort_order, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rough', ?, ?, 0,
                     CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              archive.id,
              stage.name,
              stage.time,
              stage.type,
              stage.priceStart,
              stage.priceHigh,
              stage.priceLow,
              stage.priceEnd,
              stage.summary,
              stage.actionRule,
              stage.evidence,
              stage.sortOrder,
              stage.note
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-product-archive-gazijie-supply-floor-20260906', CURRENT_TIMESTAMP,
                   '品种档案', 'update', '嘎子姐', 'success', ?, ?,
                   '/risk-control/product-archives', 'business', 'business',
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              change: 'refine-supply-pressure-floors-and-anniversary-online-release',
              historicalStressFloor: '400元出头，日期与精确价格待核',
              postReleaseObservedFloor: '500元附近',
              currentObservationDate: '2026-09-05',
              currentQiandaoPrice: 511,
              currentGroupBidApprox: 510
            }),
            String(archive.id)
          ]
        );
      }
    }
  },
  {
    id: '20260907_001_close_facailong_influencer_hot_potato',
    name: 'Close Facai Long influencer case after high-price dump and short squeeze',
    run: async (db: any) => {
      const marker = '击鼓传花坐实（2026-09-07）';
      const laterOutcome = `截至2026-07-23：原价约670元在数日内出现2600元真实成交，后续还看到约6000-7000元的拉升区间；首发约6000套、下一批约13000套，当时仍在观察后续放量由谁接盘。

${marker}：大网红本人亲自上阵、加价卖货。币圈一批大佬反过来砸盘做空，网红认怂。原价抢到的没事；后来高价收货的挂树上。这就是典型击鼓传花，看谁接最后一棒。7月“真成交不等于真承接、不高位补票”被这轮出货和砸盘验证。龙银币后来也进过同一直播盘，但炒作远弱于龙钞/发财龙专标，不按钞的专标涨幅外推到币。`;
      const summaryConclusion = '网红专标是击鼓传花。原价门槛货没事，高价收货挂树。大网红亲自加价卖后，币圈大佬砸盘做空，本人认怂。7月判断“真成交不等于可持续承接、高位不补票”成立；后续放量观察被这轮亲自出货提前验证。';
      const treeType = '网红带货/击鼓传花/高位接货挂树';
      const extractedLesson = '真实成交不等于可持续承接。判断网红专标不能只看当前成交价，要同时看首发流通量、后续批次、每批规模、买家结构和退出流动性。首发6000套形成的稀缺价格，不能直接外推到后续13000套；后续供给超过首发时，必须重新判断承接。原价没抢到不算亏，数日翻几倍更不能因错失感高位补票。网红亲自加价出货，就是击鼓传花进入兑现段：运营方开始把货卖给市场，高位收货者就是最后一棒。原价抢到只说明过了门槛，不证明后面加价买还能安全退出。被砸盘、认怂之后，不能用“曾经涨到过”为高位接货平反。';
      const shortLesson = '击鼓传花看最后一棒；原价没事，高价收的挂树。';
      const exposedProblem = '真实成交容易让人把“有人接”误判成“价格安全”。网红亲自加价出货是击鼓传花进入兑现段的信号；把加价卖当成还有下一棒，高位收货者就会成为最后接盘的人。';
      const rootCauseType = '网红流量制造稀缺 + 击鼓传花 + 高位接货挂树（已验证）';
      const note = '来源为用户亲自参与和市场观察。2026-07-23先确认2600元附近真实成交，当时第二批约13000套尚未验证。2026-09-07补后续：网红亲自加价卖、币圈砸盘做空后认怂；原价没事、高价收货挂树。不补造砸盘后的精确成交价。';
      const title = '发财龙网红专标击鼓传花挂树案例';
      const judgmentAtThatTime = '2600元真实成交只能证明此刻有人愿意接，并不能证明该溢价能够覆盖后续供给。首发筹码少、参与门槛高、网红流量集中时，价格可以被持续抬高；但下一批13000套超过首发两倍，接盘资金和真实终端需求将面临明显压力。当前判断仍是高位不追，并重点观察新买家来自原始粉丝、二级投机者还是拉升资金自身。 带4标10相对不带4标十的价差由负转正，说明需求不是泛化到全部龙钞，而是直接集中到发财龙所需底货。';
      const actionAtThatTime = '没有为粉丝团3级额外刷礼物，也没有拿到原价货。2600元已有真实成交后仍不高位补票。后续围绕第二批13000套的发布时间、实际流通量、成交速度、买卖价差和低价抛单进行观察；如果原价持有，应把后续放量节点作为优先兑现窗口，而不是继续用当前成交价外推。';
      const background = '快手千万级网红带货，并在PMG开设名为“发财龙”的专标。参与抢购要求粉丝团达到3级，一般还需要额外刷礼物，实际参与成本和准入门槛不只是670元原价。用户曾参与，但没有为升级粉丝团继续刷礼物，因此没有抢到。当前已确认2600元附近存在真实成交。供给采用分批释放：本次首发6000套，下一批计划13000套，已知总量至少19000套。 发财龙实际使用“标10带4”，不是散张或不带4标10。';

      if (await migrationTableExists(db, 'tree_hanging_cases')) {
        const existing = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM tree_hanging_cases
           WHERE COALESCE(is_deleted, 0) = 0
             AND (project_name = '发财龙（PMG网红专标）'
                  OR title LIKE '发财龙网红专标%')
           ORDER BY id LIMIT 1`
        );
        const params = [
          title,
          '纪念钞',
          '发财龙（PMG网红专标）',
          '2026-07-23',
          treeType,
          summaryConclusion,
          background,
          judgmentAtThatTime,
          actionAtThatTime,
          laterOutcome,
          rootCauseType,
          exposedProblem,
          extractedLesson,
          shortLesson,
          note
        ];
        if (existing) {
          await dbRun(
            db,
            `UPDATE tree_hanging_cases
             SET title = ?, track = ?, project_name = ?, review_date = ?, tree_type = ?,
                 summary_conclusion = ?, background = ?, judgment_at_that_time = ?,
                 action_at_that_time = ?, later_outcome = ?, root_cause_type = ?,
                 exposed_problem = ?, extracted_lesson = ?, short_lesson = ?, note = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [...params, existing.id]
          );
        } else {
          await dbRun(
            db,
            `INSERT INTO tree_hanging_cases
              (title, track, project_name, review_date, tree_type, summary_conclusion,
               background, judgment_at_that_time, action_at_that_time, later_outcome,
               root_cause_type, exposed_problem, extracted_lesson, short_lesson, note,
               is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            params
          );
        }
      }

      if (await migrationTableExists(db, 'behavior_cases')) {
        const facaiCase = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_cases
           WHERE is_deleted = 0
             AND (title LIKE '发财龙网红专标%'
                  OR project_name = '发财龙（PMG网红专标）')
           ORDER BY id LIMIT 1`
        );
        if (facaiCase) {
          const facaiPricingAnalysis = JSON.stringify({
            basePriceLabel: '原始发售价',
            basePrice: 670,
            observedPriceLabel: '拉升后高位区间（砸盘前）',
            observedPriceLow: 6000,
            observedPriceHigh: 7000,
            priceSignalType: 'market_reference',
            conditionStack: ['PMG网红专标', '粉丝团渠道', '团队持续抬价收货', '网红亲自加价出货', '币圈砸盘做空'],
            buyerBreadth: 'concentrated',
            keyBuyerDependency: 'high',
            exitLiquidity: 'thin',
            verificationNote: '高位区间曾到约6000-7000；网红亲自加价卖后被砸盘认怂。原价抢到的没事，高价收货挂树。不补造砸盘后的精确成交价。'
          });
          await dbRun(
            db,
            `UPDATE behavior_cases
             SET title = ?,
                 background = ?,
                 visible_information = ?,
                 pressure_context = ?,
                 result = ?,
                 outcome_type = 'mixed',
                 evidence_role = 'boundary',
                 self_response = ?,
                 learn_to_keep = ?,
                 learn_to_avoid = ?,
                 applicability_boundary = ?,
                 pricing_analysis_json = ?,
                 note = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              '发财龙网红专标：击鼓传花，高位收货挂树',
              '团队申请PMG网红专标，借助千万级网红的粉丝影响力首轮按低价或市场价销售，再由一部分人持续在市场加价收货，逐级抬高价格并吸引跟风盘。行业里类似玩法还会更换为如意、比特、中华等不同专标名称。龙银币后来也进过同一直播盘，但炒作远弱于龙钞专标。',
              '原价约670元，早期数日达到约2600元，高位曾到约6000-7000元；首发约6000套，后续还有约13000套。成交可以真实存在，但价格形成高度依赖团队运营、粉丝渠道和持续抬价收货。',
              '真实成交、网红光环和连续上涨会让人产生“还有下一棒”的错觉；网红亲自加价卖货时，最容易让人以为还能再传一棒。',
              '后续大网红亲自上阵加价卖货，币圈大佬砸盘做空后认怂。原价抢到的没事，后来高价收货的挂树上。击鼓传花坐实，看谁接最后一棒。上涨没有证明高位参与安全。',
              '专标先拆底货价值、运营溢价和核心团队买盘；真成交只证明当下有人换手。网红亲自加价出货后，高位收货者就是最后一棒。没有独立买家宽度和退出深度时，不把运营出来的稀缺价外推，更不在高位补票。',
              '吸收团队在标签、流量、渠道和价格节奏上的运营能力，同时学会识别谁在创造需求、谁在出货兑现。原价过门槛和后面加价收货必须分开看。',
              '避免把专标名称当成自然稀缺，避免因为真实成交和继续上涨就认为后续一定有人接盘，避免在网红亲自加价卖时去接最后一棒。',
              '适用于网红专标、圈层专标和运营型小众收藏品；不用于否定首日、满分、顶级号码等可核验的真实组合稀缺，两类案例必须分开分析。也不把龙钞专标的炒作强度套到后来加入的龙银币上。',
              facaiPricingAnalysis,
              '2026-09-07关闭观察：网红亲自加价卖、被砸盘后认怂；原价没事、高价收货挂树。砸盘后的精确成交价未留存，不补造。',
              facaiCase.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-tree-case-facailong-hot-potato-20260907', CURRENT_TIMESTAMP,
                   '风控中心', 'update', '发财龙网红专标击鼓传花挂树案例', 'success', ?, NULL,
                   '/review/case', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              change: 'close-facailong-influencer-hot-potato',
              marker,
              originalPriceSafe: true,
              highPriceHung: true,
              inventedPostCrashPrice: false
            })
          ]
        );
      }
    }
  },
  {
    id: '20260907_002_mark_icbc_lucky_circle_unplayable',
    name: 'Mark ICBC 25 dragon lucky-number circle as record-only and unplayable',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      const marker = '圈外玩不了（2026-09-07）';
      const behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases
         WHERE is_deleted = 0
           AND (project_name = '工商25龙银币智能卡'
                OR title LIKE '工商25龙：首日+70分+如意王%')
         ORDER BY id LIMIT 1`
      );
      if (!behaviorCase) return;

      const pricingAnalysis = JSON.stringify({
        basePriceLabel: '工商25龙普通卡参考价',
        basePrice: 1000,
        observedPriceLabel: '首日+70分+圈层目标号“如意王”收购报价带',
        observedPriceLow: 17000,
        observedPriceHigh: 20000,
        priceSignalType: 'bid',
        conditionStack: ['龙头', '首日', '评级70分', '圈层目标号：如意王'],
        buyerBreadth: 'concentrated',
        keyBuyerDependency: 'high',
        exitLiquidity: 'thin',
        verificationNote: '8月记录圈层目标号收购约17000元。2026-09-07用户补记：前几天约17500，现收购约20000。全程按圈层收购报价记录，不按普遍市价，不补造成交。非圈层目标号码价格低很多。抬价只证明圈子还在收自己的号，不证明圈外能玩、能卖、能退出。'
      });

      await dbRun(
        db,
        `UPDATE behavior_cases
         SET title = ?,
             source_note = ?,
             visible_information = ?,
             pressure_context = ?,
             action_taken = ?,
             result = ?,
             outcome_type = 'ongoing',
             evidence_role = 'boundary',
             self_response = ?,
             learn_to_keep = ?,
             learn_to_avoid = ?,
             applicability_boundary = ?,
             linked_rule_refs_json = ?,
             pricing_analysis_json = ?,
             note = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          '工商25龙：首日+70分+如意王圈层定价，圈外玩不了',
          '来自本人持续观察的行业收货信息。报价只记圈层目标号收购，不按普遍市场价；同条件非目标靓号低很多。这种结构只记录，圈外不参与。',
          '可见信息是：工商25龙普通卡约1000元；一张同时满足“龙头+首日+评级70分+如意王”的卡，由指定圈子定价。8月圈层收购约17000元，前几天约17500元，2026-09-07收购约20000元。同样是龙头、70分和靓号，但不是圈层目标号，价格会低很多。',
          '看见十几倍、二十倍报价和连续抬价，容易把“龙头+首日+70分+靓号”误记成翻倍公式，也容易让圈外人觉得还能跟上。从准入、信息、资金和退出看，这都不是自己能玩的盘子。',
          '不追入。只拆开记录底货、首日、评级、普通靓号、圈层目标号、买家宽度和退出深度。圈外不建立参与仓，包括所谓低价小量埋伏也不再作为这张号的操作选项。',
          `${marker}：圈层目标号收购从约17500抬到约20000。仍是指定圈子收购报价，不是普遍市价，也不是所有70分靓号。这种就是记录，玩不了。不是圈子的人、不知道他们认哪些号、单张两万元、买家宽度极窄、圈层停收后没有自己的退出——从哪里看都玩不了。20000不打开追入。`,
          '圈外只记录，不参与。按“底货→首日→评级→号码等级→是否圈层目标号→买家宽度→退出深度”拆开看，是为了避免误入，不是为了找入场。目标号报价不外推。',
          '识别固定玩家圈层真正认可的号码和收货节奏，用来当边界样本；看到圈层定价，先判断自己是不是那个圈子的人。',
          '避免把龙头+首日+70分+靓号当成翻倍公式，避免把圈内目标号报价外推到所有靓号，避免在圈层抬价后以任何仓位追入。这种号从准入、信息、资金、退出哪边看都玩不了。',
          '适用于首日、评级、号码被固定圈层定价的小众收藏品。圈外默认只记录。普通靓号、标准品和买家广泛的通货不能照搬；也不能用这张号的20000去解释25信泰或其它龙银币涨幅。',
          JSON.stringify([
            '龙头+首日+70分+靓号只是稀缺入场券，不是翻倍公式',
            '特定圈层认可、持续收货和真实成交同时成立，才承认额外溢价',
            '圈外只记录，不参与；高位更不追',
            '圈层停收后，价格可能回落到普通70分或普通靓号价格带',
            '从准入、信息、资金、退出看都玩不了，就不玩'
          ]),
          pricingAnalysis,
          '2026-09-07校准：前几天约17500、现收购约20000。结论从“观察能否参与”改为“只记录，圈外玩不了”。不把收购报价写成已成交。',
          behaviorCase.id
        ]
      );

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-icbc-lucky-unplayable-20260907', CURRENT_TIMESTAMP,
                   '人因案例库', 'update', '工商25龙：首日+70分+如意王圈层定价，圈外玩不了', 'success', ?, ?,
                   '/review/human-cases', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              change: 'mark-icbc-lucky-circle-unplayable',
              bidLow: 17000,
              bidMidRecent: 17500,
              bidHigh: 20000,
              playable: false
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20260911_001_seed_iphone17_eol_stocking_case',
    name: 'Seed ongoing iPhone 17 EOL stocking observation without writing an outcome',
    run: async (db: any) => {
      const title = '2026 iPhone 17 停产涨价囤货观察（进行中 V0.1）';
      const behaviorTitle = 'iPhone 17停产涨价叙事：看不清先不参加，杠杆囤货另记账';
      const marker = '认知冻结日：2026-09-11';

      let marketReview: { id: number } | undefined;
      if (await migrationTableExists(db, 'market_reviews')) {
        marketReview = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM market_reviews
           WHERE is_deleted = 0
             AND (title = ? OR project_name = 'iPhone 17系列')
           ORDER BY id LIMIT 1`,
          [title]
        );
        if (!marketReview) {
          await dbRun(
            db,
            `INSERT INTO market_reviews
              (title, track, project_name, review_date, market_type_preset,
               market_type_custom, summary_conclusion, short_lesson, background,
               market_start, market_evolution, key_turning_points, later_outcome,
               exposed_problem, extracted_lesson, note, is_deleted, created_at, updated_at)
             VALUES (?, '苹果手机', 'iPhone 17系列', '2026-09-11', '自定义', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                     0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              title,
              '叙事囤货 / 价格尚未兑现 / 杠杆库存风险 / 进行中',
              '截至2026-09-11，二级市场把“17停产 + 18涨价并发布”推成17系列会大涨。9月前后档口和撸货圈子已在囤货，少则几十台、多则几百上千台。本地档口价截止2026-09-10没有出现这轮叙事承诺的大涨：普通款横盘，Pro略回，Pro Max小尖后回吐。本人因成本高、看不清局势没有参加。后期涨不涨未知，不写结局。',
              '叙事加囤货不等于已经涨价。不加杠杆，一台亏也就一两百；加了杠杆，涨了还行，不涨就废了，得赔死。看不清就先不参加。',
              '一、现象\n\n用户一直在关注，但没有参与。市场叙事是：苹果17系列将停产，苹果18涨价并发布，所以17系列会在二级市场大涨。大约2026年9月前后，陆陆续续有二级档口和撸货圈子开始囤货，规模少则几十台，多则几百上千台。囤货规模来自现场观察，不补造成交量和精确库存。\n\n价格只使用本地生意库里的二级档口报价，当前主要来源为潮收汇苹果备用报价；这就是二级市场行情，不是官方零售价，也不是本人成交价。',
              '二、当前可见的叙事链（待验证）\n\n17停产预期\n→ 18涨价并发布\n→ 二级推断17会更稀缺或更有性价比\n→ 档口和撸货圈子提前囤货\n→ 价格被预期提前抬升。\n\n截至冻结日，后半段“价格被抬升”没有被本地报价证实。停产时点、18官方价和真实终端需求都还没有独立核验，不把这条链写成已确认因果。',
              '三、本地价格（截止2026-09-10，冻结日为2026-09-11）\n\n只记三个常跟型号，价格为当日档口报价带或当日末条，不把多源同日差异补造成交。\n\niPhone 17 256G：8月下旬至9月1日约5900元；9月4日到5930元，是本地序列高点；9月10日回到5900元。相对4月25–26日低点5350元是涨过的，但九月囤货窗口没有新一轮大涨。\n\niPhone 17 Pro 256G：8月20日约7950元（当日约7900–7990）；9月7日约7960元；9月10日7930元（当日约7900–7990）。相对3月7日首录约8860元、3月中旬约9000元，仍明显更低。\n\niPhone 17 Pro Max 256G：8月20日约8960元；9月4–7日到9040–9050元；9月10日9000元（当日约8990–9000）。相对3月7日首录约9730元、3月25日约9870元，仍明显更低。\n\n对照叙事“九月大涨”：普通款横盘，Pro持平略回，Pro Max只有一个很快回吐的小尖。这只能否定“已经大涨”，不能证明以后一定跌、也不能证明以后不会涨。',
              '四、待验证\n\n1. 17停产和18涨价发布是否按市场说的时点发生，官方价差实际有多大；\n2. 囤货是消化了还是还在加仓，有没有档口开始限收、降价或甩货；\n3. 本地档口价是否出现明显脱离8–9月中枢的上涨或下跌；\n4. 加杠杆收货的档口会不会在下跌时爆雷、跑路或连环甩货；\n5. 如果后来真涨，涨的是缺货还是杠杆资金自我实现，不能用结果倒推9月11日当时已经看对。',
              '五、当前不能下的结论\n\nV0.1不写结局：\n\n1. 不确认17后来一定大涨；\n2. 不确认现在是顶部或已经证伪；\n3. 不把9月10日的横盘/小回写成趋势反转；\n4. 不把“没参加”事后解释成已经赚到了踏空保护。本人当时只是成本高、看不清，不是预测它会跌。',
              '叙事可以把未来事件提前折进库存，但库存本身不是价格。不加杠杆时，一台普通回撤大约一两百，是可计算的货损。加了杠杆，涨了还行；不涨或下跌就会叠加利息、压货和甩货，普通波动变成爆雷、跑路和赔死。上涨时账面好看，不能拿来证明杠杆库存安全。',
              '六、案例价值\n\n用来观察标准化工业品在“换代停产叙事—渠道囤货—价格是否兑现—杠杆库存是否爆雷”中的完整过程。V0.1只冻结2026-09-11当时看见的信息和推理，供以后对照，不拿后来的涨跌改写当时判断。',
              `版本：V0.1\n状态：进行中\n${marker}\n价格数据截止日：2026-09-10\n数据口径：本地生意库苹果手机档口报价（当前源：潮收汇苹果备用报价）；囤货规模和杠杆收货来自用户现场观察，未独立核验台数和杠杆倍数。\n本人立场：关注，未参与。后续行情由用户自行更新。\n\n更新纪律：\n1. 价格中枢、停产/发布、甩货或爆雷等关键变化只新增带日期记录，形成V0.2，不改写V0.1原判断；\n2. 行情告一段落后再形成V1.0，分别回答叙事对了没、囤货有没有变成涨价、杠杆有没有爆；\n3. 结局出现前，不补写大涨、崩盘或最终中枢。`
            ]
          );
          marketReview = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM market_reviews
             WHERE title = ? AND is_deleted = 0
             ORDER BY id LIMIT 1`,
            [title]
          );
        }
      }

      if (await migrationTableExists(db, 'behavior_cases')) {
        let behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_cases
           WHERE is_deleted = 0
             AND (title = ? OR project_name = 'iPhone 17系列')
           ORDER BY id LIMIT 1`,
          [behaviorTitle]
        );
        if (!behaviorCase) {
          const pricingAnalysis = JSON.stringify({
            basePriceLabel: 'iPhone 17 256G 本地档口价（2026-09-10）',
            basePrice: 5900,
            observedPriceLabel: '九月囤货窗口本地档口报价带（三型号，截止2026-09-10）',
            observedPriceLow: 5900,
            observedPriceHigh: 9050,
            priceSignalType: 'market_reference',
            conditionStack: ['17停产叙事', '18涨价并发布叙事', '二级档口囤货', '撸货圈子', '部分杠杆收货'],
            buyerBreadth: 'concentrated',
            keyBuyerDependency: 'high',
            exitLiquidity: 'unknown',
            verificationNote: '价格取本地档口报价，不是成交。17 256G 9/10为5900；Pro 9/10约7930；Pro Max 9/4–7曾到9040–9050，9/10回9000。囤货规模和杠杆未核验台数、倍数。不把报价写成已涨或已崩。'
          });
          await dbRun(
            db,
            `INSERT INTO behavior_cases
              (title, origin_type, subject_alias, source_note, evidence_level, case_date,
               track, project_name, background, visible_information, pressure_context,
               action_taken, result, action_quality, outcome_type, evidence_role,
               self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
               linked_rule_refs_json, source_type, source_id, source_snapshot_json,
               pricing_analysis_json, note, is_deleted, created_at, updated_at)
             VALUES (?, 'self', ?, ?, 'first_hand', '2026-09-11',
                     '苹果手机', 'iPhone 17系列', ?, ?, ?,
                     ?, ?, 'good', 'ongoing', 'boundary',
                     ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0,
                     CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              behaviorTitle,
              '自己观察，未参与',
              '价格证据来自本地生意库二级档口报价，截止2026-09-10。囤货规模、撸货圈子和部分档口加杠杆收货来自用户持续观察，未独立核验台数和杠杆倍数。',
              '苹果17系列因停产预期，叠加苹果18涨价并发布，被二级市场推断会大涨。大约9月前后，档口和撸货圈子开始囤货，少则几十台，多则几百上千台。本人一直关注，但跟自己没有直接买卖关系。',
              '本地档口价没有兑现“已经大涨”：17 256G从8月下旬5900元到9月10日仍是5900元，中间9月4日到过5930元；Pro从约7950元到7930元；Pro Max从约8960元到过9050元后又回9000元。同时有人用叙事说服自己继续收货。',
              '别人已经在囤、规模还不小，容易让人觉得“再不进就没货”。不加杠杆时，一台最多也就亏一两百；一旦加杠杆收货，涨了还行，不涨就废了，得赔死。账面只要暂时不跌，杠杆风险看不出来。',
              '没有参加。原因是成本高，加上看不清局势，不是因为已经判断它会跌。',
              '截止2026-09-11，这轮叙事囤货还没有变成大涨。后期会不会涨不知道。案例保持进行中，先把“没参加”和“杠杆收货风险”记下，等后续价格、甩货或爆雷再追加。',
              '看不清、单次资金又重，就先站在场外观察。价格以本地档口数据为准，不跟口头叙事走。别人囤货只证明有人在赌。不加杠杆，一台普通回撤大约一两百；加杠杆后不涨就会赔死。',
              '吸收“换代叙事会出现、渠道会提前囤”这条观察能力；同时把价格有没有动、库存是不是杠杆这两件事分开看。',
              '避免把停产/涨价故事直接翻译成一定会大涨；避免在看不清时为了不踏空去跟风收货；尤其避免用杠杆去扛还没兑现的工业品库存。不加杠杆最多一台一两百，加杠杆不涨就废了。',
              '适用于换代电子产品、渠道囤货和带融资的库存生意；不用于否定无杠杆、少量、退出清楚的正常周转。也不把9月11日的横盘外推成后来一定跌或一定涨。',
              JSON.stringify([
                '叙事和库存不能代替价格',
                '看不清且成本高就先不参加',
                '不加杠杆一台普通回撤大约一两百；加杠杆不涨就会赔死'
              ]),
              marketReview ? 'market_review' : '',
              marketReview ? String(marketReview.id) : '',
              JSON.stringify({
                capturedBy: 'migration-20260911_001',
                sourceType: marketReview ? 'market_review' : '',
                sourceId: marketReview ? String(marketReview.id) : '',
                cognitionFrozenAt: '2026-09-11',
                priceDataThrough: '2026-09-10',
                participated: false,
                inventedPostMove: false
              }),
              pricingAnalysis,
              `${marker}。价格数据截止2026-09-10。本人未参与。后续行情由用户自行更新。不改写当日“看不清所以不参加”。`
            ]
          );
          behaviorCase = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM behavior_cases
             WHERE title = ? AND is_deleted = 0
             ORDER BY id LIMIT 1`,
            [behaviorTitle]
          );
        }

        if (behaviorCase && await migrationTableExists(db, 'behavior_case_pattern_links')) {
          const patternLinks = [
            { name: '过度下注', role: 'primary' },
            { name: '抢跑/没有等待', role: 'secondary' },
            { name: '研究与推演停在表层', role: 'secondary' }
          ];
          for (const link of patternLinks) {
            const pattern = await dbGet<{ id: number }>(
              db,
              `SELECT id FROM behavior_patterns
               WHERE name = ? AND is_deleted = 0 AND status = 'active'
               ORDER BY id LIMIT 1`,
              [link.name]
            );
            if (!pattern) {
              throw new Error(`Required behavior pattern is missing: ${link.name}`);
            }
            await dbRun(
              db,
              `INSERT OR IGNORE INTO behavior_case_pattern_links
                (case_id, pattern_id, role, note, created_at, updated_at)
               VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [behaviorCase.id, pattern.id, link.role]
            );
          }
        }

        if (behaviorCase && await migrationTableExists(db, 'audit_logs')) {
          await dbRun(
            db,
            `INSERT OR IGNORE INTO audit_logs
              (id, timestamp, module, action, target, status, detail, entity_id,
               path, domain, workspace, created_at, updated_at)
             VALUES ('audit-human-case-iphone17-eol-stocking-20260911', CURRENT_TIMESTAMP,
                     '人因案例库', 'create', ?, 'success', ?, ?,
                     '/review/human-cases', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              behaviorTitle,
              JSON.stringify({
                version: 'V0.1',
                status: 'ongoing',
                participated: false,
                priceDataThrough: '2026-09-10',
                primaryPattern: '过度下注'
              }),
              String(behaviorCase.id)
            ]
          );
        }
      }

      if (marketReview && await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-market-review-iphone17-eol-stocking-v01-20260911', CURRENT_TIMESTAMP,
                   '行情复盘', 'create', ?, 'success', ?, ?, '/review/market',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              version: 'V0.1',
              status: 'ongoing',
              cognitionFrozenAt: '2026-09-11',
              priceDataThrough: '2026-09-10',
              conclusionPolicy: 'freeze-current-information-without-writing-outcome',
              participated: false
            }),
            String(marketReview.id)
          ]
        );
      }
    }
  },
  {
    id: '20260911_002_refine_iphone17_unlevered_vs_leverage_loss',
    name: 'Clarify iPhone 17 unlevered per-unit loss versus leveraged wipeout',
    run: async (db: any) => {
      const marker = '不加杠杆，一台亏也就一两百';
      const lossStructure = '不加杠杆时，一台普通回撤大约一两百，是可计算的货损。加了杠杆，涨了还行；不涨或下跌就会叠加利息、压货和甩货，普通波动变成爆雷、跑路和赔死。上涨时账面好看，不能拿来证明杠杆库存安全。';

      if (await migrationTableExists(db, 'market_reviews')) {
        const review = await dbGet<{
          id: number;
          short_lesson: string;
          exposed_problem: string;
          note: string;
        }>(
          db,
          `SELECT id, short_lesson, exposed_problem, note
           FROM market_reviews
           WHERE COALESCE(is_deleted, 0) = 0
             AND project_name = 'iPhone 17系列'
           ORDER BY id LIMIT 1`
        );
        if (review && !String(review.exposed_problem || '').includes(marker) && !String(review.short_lesson || '').includes(marker)) {
          const note = String(review.note || '').includes('后续行情由用户自行更新')
            ? review.note
            : [String(review.note || '').trim(), '后续行情由用户自行更新。2026-09-11补充：不加杠杆一台最多一两百，加杠杆不涨就废了、得赔死。'].filter(Boolean).join('\n');
          await dbRun(
            db,
            `UPDATE market_reviews
             SET short_lesson = ?,
                 exposed_problem = ?,
                 note = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              '叙事加囤货不等于已经涨价。不加杠杆，一台亏也就一两百；加了杠杆，涨了还行，不涨就废了，得赔死。看不清就先不参加。',
              `叙事可以把未来事件提前折进库存，但库存本身不是价格。${lossStructure}`,
              note,
              review.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'behavior_cases')) {
        const behaviorCase = await dbGet<{
          id: number;
          pressure_context: string;
          self_response: string;
          learn_to_avoid: string;
          linked_rule_refs_json: string;
          note: string;
        }>(
          db,
          `SELECT id, pressure_context, self_response, learn_to_avoid, linked_rule_refs_json, note
           FROM behavior_cases
           WHERE is_deleted = 0
             AND project_name = 'iPhone 17系列'
           ORDER BY id LIMIT 1`
        );
        if (behaviorCase && !String(behaviorCase.self_response || '').includes('一台普通回撤大约一两百')) {
          let linkedRules: string[] = [];
          try {
            const parsed = JSON.parse(behaviorCase.linked_rule_refs_json || '[]');
            if (Array.isArray(parsed)) linkedRules = parsed.map((item) => String(item));
          } catch {
            linkedRules = [];
          }
          const leverageRule = '不加杠杆一台普通回撤大约一两百；加杠杆不涨就会赔死';
          if (!linkedRules.some((item) => item.includes('一两百'))) {
            linkedRules = linkedRules.filter((item) => item !== '杠杆收货把普通波动升级成爆雷风险');
            linkedRules.push(leverageRule);
          }
          const note = String(behaviorCase.note || '').includes('后续行情由用户自行更新')
            ? behaviorCase.note
            : [String(behaviorCase.note || '').trim(), '后续行情由用户自行更新。2026-09-11补充：不加杠杆一台最多一两百，加杠杆不涨就废了、得赔死。'].filter(Boolean).join('\n');
          await dbRun(
            db,
            `UPDATE behavior_cases
             SET pressure_context = ?,
                 self_response = ?,
                 learn_to_avoid = ?,
                 linked_rule_refs_json = ?,
                 note = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              '别人已经在囤、规模还不小，容易让人觉得“再不进就没货”。不加杠杆时，一台最多也就亏一两百；一旦加杠杆收货，涨了还行，不涨就废了，得赔死。账面只要暂时不跌，杠杆风险看不出来。',
              '看不清、单次资金又重，就先站在场外观察。价格以本地档口数据为准，不跟口头叙事走。别人囤货只证明有人在赌。不加杠杆，一台普通回撤大约一两百；加杠杆后不涨就会赔死。',
              '避免把停产/涨价故事直接翻译成一定会大涨；避免在看不清时为了不踏空去跟风收货；尤其避免用杠杆去扛还没兑现的工业品库存。不加杠杆最多一台一两百，加杠杆不涨就废了。',
              JSON.stringify(linkedRules),
              note,
              behaviorCase.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-iphone17-unlevered-vs-leverage-loss-20260911', CURRENT_TIMESTAMP,
                   '人因案例库', 'update', 'iPhone 17停产涨价叙事：看不清先不参加，杠杆囤货另记账', 'success', ?, NULL,
                   '/review/human-cases', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              change: 'clarify-unlevered-per-unit-vs-leveraged-wipeout',
              unleveredPerUnitLoss: '100-200',
              leveragedIfNotUp: 'wipeout'
            })
          ]
        );
      }
    }
  },
  {
    id: '20260912_002_record_gazijie_520_temporary_stabilize',
    name: 'Record Gazijie 520-area temporary stabilize after anniversary dump',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'product_archives'))) return;

      const archive = await dbGet<any>(
        db,
        `SELECT id, experience_note, pending_questions
         FROM product_archives
         WHERE category_name = '泡泡玛特'
           AND (
             object_name = '嘎子姐'
             OR (object_name = 'Zsiga' AND COALESCE(variant_name, '') IN ('', '向往之处', '嘎子姐'))
           )
           AND COALESCE(is_deleted, 0) = 0
         ORDER BY CASE WHEN object_name = 'Zsiga' THEN 0 ELSE 1 END, id
         LIMIT 1`
      );
      if (!archive) return;

      const marker = '2026-09-12：520附近暂时稳定';
      const appendOnce = (current: unknown, key: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(key)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      await dbRun(
        db,
        `UPDATE product_archives
         SET experience_note = ?,
             pending_questions = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          appendOnce(
            archive.experience_note,
            marker,
            `${marker}。周年庆砸到511后没有继续创新低。本地千岛9月6–11日报513、520、519、519、533、529，落在520附近。用户同日观察：交易群520收不太好收，千岛也基本在520+。510收货已经站不住，但只定义为暂时稳定，不把520写成新底或买入许可。`
          ),
          appendOnce(
            archive.pending_questions,
            '2026-09-12更新：群内约510元收货已不再容易',
            '2026-09-12更新：群内约510元收货已不再容易。当前观察转为520收不太好收、千岛520+能否维持，以及后续是否还有新一轮补货。暂时稳定不等于供给结束。'
          ),
          archive.id
        ]
      );

      if (await migrationTableExists(db, 'product_archive_stages')) {
        const dumpStage = await dbGet<{ id: number; time_text: string }>(
          db,
          `SELECT id, time_text
           FROM product_archive_stages
           WHERE archive_id = ?
             AND stage_name = '2026周年庆线上放货消化'
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [archive.id]
        );
        if (dumpStage && String(dumpStage.time_text || '').includes('进行中')) {
          await dbRun(
            db,
            `UPDATE product_archive_stages
             SET time_text = '2026-08-24至2026-09-05',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [dumpStage.id]
          );
        }

        const stabilizeName = '2026-09 放货后520附近暂时企稳';
        const existingStabilize = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM product_archive_stages
           WHERE archive_id = ?
             AND stage_name = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [archive.id, stabilizeName]
        );
        if (!existingStabilize) {
          await dbRun(
            db,
            `INSERT INTO product_archive_stages
              (archive_id, stage_name, time_text, stage_type, price_start, price_high,
               price_low, price_end, stage_summary, action_rule, evidence_note,
               confidence, sort_order, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rough', ?, ?, 0,
                     CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              archive.id,
              stabilizeName,
              '2026-09-06至2026-09-12（暂时稳定，进行中）',
              '放货后承接 / 暂时企稳',
              513,
              533,
              513,
              529,
              '周年庆砸到511后没有继续创新低。本地千岛9月6–11日在513–533元，最新9月11日529元，落在520附近。2026-09-12用户观察：交易群520收不太好收，千岛也基本在520+。510收货价已经站不住，但没有证明新一轮大补结束，也不把520写成可以追的新底。',
              '暂时观察520附近承接，不把520当成新底或买入许可。若群收重新撤到510以下或千岛再创新低，回到放货消化；若出现持续大补，400元出头的极端压力锚重新打开。',
              '价格证据：本地千岛2026-09-05为511元，9月6–11日报513、520、519、519、533、529。市场证据：用户2026-09-12观察交易群520收不太好收、千岛基本520+。9月12日当天千岛精确价尚未入库，不补造。',
              3,
              '暂时稳定。后续行情继续观察补货和520承接，不外推反转。'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-product-archive-gazijie-520-stabilize-20260912', CURRENT_TIMESTAMP,
                   '品种档案', 'update', '嘎子姐', 'success', ?, ?,
                   '/risk-control/product-archives', 'business', 'business',
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              change: 'record-520-temporary-stabilize',
              observationDate: '2026-09-12',
              qiandaoThrough: '2026-09-11',
              qiandaoLatest: 529,
              groupBid: '520 hard to fill',
              notABuySignal: true
            }),
            String(archive.id)
          ]
        );
      }
    }
  },
  {
    id: '20260912_003_start_gazijie_layered_core_position',
    name: 'Start Gazijie core position as layered entry without filling all at once',
    run: async (db: any) => {
      const marker = '2026-09-12：底仓分层占位，禁止一次打满';
      const planName = '嘎子姐底仓分层占位';

      let annualItemId: number | undefined;
      if (await migrationTableExists(db, 'annual_plan_items') && await migrationTableExists(db, 'annual_plans')) {
        const plan = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM annual_plans
           WHERE year = 2026 AND COALESCE(is_deleted, 0) = 0
           ORDER BY id LIMIT 1`
        );
        if (plan) {
          const existingItem = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM annual_plan_items
             WHERE plan_id = ?
               AND COALESCE(is_deleted, 0) = 0
               AND category = '泡泡玛特'
               AND object_name IN ('嘎子姐', 'Zsiga')
             ORDER BY CASE WHEN object_name = 'Zsiga' THEN 0 ELSE 1 END, id LIMIT 1`,
            [plan.id]
          );
          if (existingItem) {
            annualItemId = existingItem.id;
          } else {
            await dbRun(
              db,
              `INSERT INTO annual_plan_items
                (plan_id, scope_type, category, object_name, current_role, current_action,
                 current_status, thesis, current_reason, position_rule, exit_rule,
                 downgrade_reason, resume_condition, priority_order, note,
                 is_deleted, created_at, updated_at)
               VALUES (?, '对象', '泡泡玛特', '嘎子姐', '试错', '轻仓参与', '生效中', ?, ?, ?, ?, ?, ?, 2, ?,
                       0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [
                plan.id,
                '嘎子姐只做底仓分层占位，不把泡泡玛特整体升回主做。',
                '2026-09-12：周年庆砸到511后，千岛回到520+，交易群520收不太好收。用户决定开始底仓占位，但看不清也不能一下打满，必须分层进去。整体赛道仍降级。',
                '分层买，禁止一次打满。第一层：当前520+附近少量占位，能收到再收，不加价追。第一层之后必须再观察承接和补货，不得把剩余数量一次买完。第二层：回落到500附近再加。再砸或新大补出现则停止加仓。',
                '有仓后按拉高出货/变现优先；补货再砸不加仓死扛。',
                '若出现持续大补、通货补，或520承接消失并再创新低，立即停止加仓并降回只观察。',
                '第一层装上且承接仍在、没有新大补，才评估第二层。',
                '对象例外，不影响泡泡玛特整体已降级。数量先按占位单位记，禁止一次打满。'
              ]
            );
            const inserted = await dbGet<{ id: number }>(
              db,
              `SELECT id FROM annual_plan_items
               WHERE plan_id = ? AND category = '泡泡玛特' AND object_name IN ('嘎子姐', 'Zsiga')
                 AND COALESCE(is_deleted, 0) = 0
               ORDER BY id DESC LIMIT 1`,
              [plan.id]
            );
            annualItemId = inserted?.id;
            if (annualItemId && await migrationTableExists(db, 'annual_plan_item_changes')) {
              await dbRun(
                db,
                `INSERT INTO annual_plan_item_changes
                  (plan_item_id, change_date, change_type, old_role, new_role, old_action, new_action,
                   old_status, new_status, reason, trigger_condition, evidence_note, decision_note,
                   next_action, created_at, updated_at)
                 VALUES (?, '2026-09-12', '升级', '观察', '试错', '只观察', '轻仓参与',
                         '已降级', '生效中', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [
                  annualItemId,
                  '520附近暂时稳定后开始底仓分层占位，禁止一次打满。',
                  '群里520收不太好收，千岛520+，周年庆低点511没有被立刻打穿。',
                  '这是对象例外，不是把泡泡玛特整体升回主做。',
                  marker,
                  '先做第一层少量占位，观察后再决定是否加第二层。'
                ]
              );
            }
          }
        }
      }

      if (await migrationTableExists(db, 'buying_plans')) {
        const existingPlan = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM buying_plans
           WHERE plan_name = ? AND object_name IN ('嘎子姐', 'Zsiga')
           ORDER BY CASE WHEN object_name = 'Zsiga' THEN 0 ELSE 1 END, id LIMIT 1`,
          [planName]
        );
        if (!existingPlan) {
          const batches = [
            {
              id: 'gazijie-core-layer-1',
              target_price: 530,
              plan_quantity: 1,
              completed_quantity: 0,
              remaining_quantity: 1,
              amount: 530,
              status: 'pending',
              note: '第一层：当前520+附近少量占位。能收到再收，不加价追。禁止把后面几层一起打满。'
            },
            {
              id: 'gazijie-core-layer-2',
              target_price: 500,
              plan_quantity: 1,
              completed_quantity: 0,
              remaining_quantity: 1,
              amount: 500,
              status: 'pending',
              note: '第二层：回落到500附近再加。第一层没观察完不加。到价也不一次打满。'
            }
          ];
          await dbRun(
            db,
            `INSERT INTO buying_plans
              (plan_name, category_name, object_name, variant_name, target_price, plan_quantity,
               total_amount, note, track, type, market_type_preset, status, batches,
               annual_plan_item_id, created_at, updated_at)
             VALUES (?, '泡泡玛特', '嘎子姐', '', 515, 2, 1030, ?, '潮玩', 'manual', 'standard',
                     'pending', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              planName,
              '底仓分层占位，禁止一次打满。数量先按每层1个占位单位记，要加数量只加当前层。旧的500元1个计划已取消，不再使用。',
              JSON.stringify(batches),
              annualItemId ?? null
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-gazijie-layered-core-position-20260912', CURRENT_TIMESTAMP,
                   '买入计划', 'create', ?, 'success', ?, NULL,
                   '/plan/buy', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            planName,
            JSON.stringify({
              change: 'start-layered-core-position',
              fillAllAtOnce: false,
              layer1: 530,
              layer2: 500,
              quantityUnit: 1,
              categoryStillDowngraded: true
            })
          ]
        );
      }
    }
  },
  {
    id: '20260912_004_keep_gazijie_core_position_in_plans_only',
    name: 'Remove Gazijie layered core notes from archive and keep them in buy plans',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'product_archives'))) return;
      const archive = await dbGet<{
        id: number;
        one_sentence_judgment: string;
        experience_note: string;
        pending_questions: string;
      }>(
        db,
        `SELECT id, one_sentence_judgment, experience_note, pending_questions
         FROM product_archives
         WHERE category_name = '泡泡玛特'
           AND (
             object_name = '嘎子姐'
             OR (object_name = 'Zsiga' AND COALESCE(variant_name, '') IN ('', '向往之处', '嘎子姐'))
           )
           AND COALESCE(is_deleted, 0) = 0
         ORDER BY CASE WHEN object_name = 'Zsiga' THEN 0 ELSE 1 END, id LIMIT 1`
      );
      if (!archive) return;

      const marker = '2026-09-12：底仓分层占位，禁止一次打满';
      const stripMarkerParagraphs = (current: unknown, keys: string[]) => (
        String(current || '')
          .split(/\n\n+/)
          .map((part) => part.trim())
          .filter((part) => part && !keys.some((key) => part.includes(key)))
          .join('\n\n')
      );

      const nextExperience = stripMarkerParagraphs(archive.experience_note, [marker, '必须分层进去']);
      const nextQuestions = stripMarkerParagraphs(archive.pending_questions, [
        '第一层占位后承接是否还在',
        '不能把底仓一次打满'
      ]);
      const shouldRestoreJudgment = String(archive.one_sentence_judgment || '').includes('底仓分层占位');
      if (
        !shouldRestoreJudgment
        && nextExperience === String(archive.experience_note || '').trim()
        && nextQuestions === String(archive.pending_questions || '').trim()
      ) {
        return;
      }

      await dbRun(
        db,
        `UPDATE product_archives
         SET one_sentence_judgment = ?,
             experience_note = ?,
             pending_questions = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          shouldRestoreJudgment ? '等补货把价格砸下来就干' : archive.one_sentence_judgment,
          nextExperience,
          nextQuestions,
          archive.id
        ]
      );

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-gazijie-core-position-plans-only-20260912', CURRENT_TIMESTAMP,
                   '品种档案', 'update', '嘎子姐', 'success', ?, ?,
                   '/risk-control/product-archives', 'business', 'business',
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              change: 'keep-layered-core-in-buy-plans-only',
              archiveRecordsExecution: false,
              reason: 'price-has-not-broken-500-use-plan-management'
            }),
            String(archive.id)
          ]
        );
      }
    }
  },
  {
    id: '20260914_001_qiandao_market_book',
    name: 'Add Qiandao market book snapshots, levels, trades, and price_kind',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS market_book_snapshots (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category TEXT NOT NULL,
          object_name TEXT NOT NULL,
          variant TEXT NOT NULL DEFAULT '',
          date TEXT NOT NULL,
          source_key TEXT NOT NULL,
          flash_min_price REAL,
          flash_selling_qty INTEGER,
          ask_qty INTEGER,
          bid_qty INTEGER,
          bid_price REAL,
          display_price REAL,
          price_kind TEXT NOT NULL DEFAULT 'avg_deal',
          avg_deal_price REAL,
          sweep_hint INTEGER NOT NULL DEFAULT 0,
          captured_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (source_key, category, object_name, variant, date)
        );

        CREATE TABLE IF NOT EXISTS market_book_levels (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          snapshot_id INTEGER NOT NULL,
          side TEXT NOT NULL CHECK (side IN ('ask', 'bid')),
          price REAL NOT NULL,
          qty INTEGER NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (snapshot_id) REFERENCES market_book_snapshots(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS market_trades (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          external_id TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL,
          object_name TEXT NOT NULL,
          variant TEXT NOT NULL DEFAULT '',
          source_key TEXT NOT NULL,
          traded_at TEXT NOT NULL,
          trade_date TEXT NOT NULL,
          price REAL NOT NULL,
          qty INTEGER NOT NULL,
          buyer_account_id TEXT,
          seller_account_id TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_market_book_snapshots_target_date
          ON market_book_snapshots(category, object_name, variant, date);
        CREATE INDEX IF NOT EXISTS idx_market_book_levels_snapshot
          ON market_book_levels(snapshot_id, side, price);
        CREATE INDEX IF NOT EXISTS idx_market_trades_target_date
          ON market_trades(category, object_name, variant, trade_date, traded_at);
      `);
      await ensureMigrationColumn(db, 'price_records', 'price_kind', 'TEXT');
    }
  },
  {
    id: '20260917_001_seed_iphone18_source_models',
    name: 'Seed iPhone 18 Pro/Pro Max objects and colors from the live CSHRich catalog',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '苹果手机';
      let category = await dbGet(
        db,
        "SELECT id FROM categories WHERE name = ?",
        [categoryName]
      );
      if (!category) {
        await dbRun(
          db,
          "INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          [categoryName]
        );
        category = await dbGet(
          db,
          "SELECT id FROM categories WHERE name = ?",
          [categoryName]
        );
      }
      if (!category) return;

      await dbRun(
        db,
        "UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [category.id]
      );

      const colors = ['黑色', '银色', '红色', '蓝色'];
      const objectNames = [
        'iPhone 18 Pro 256G',
        'iPhone 18 Pro 512G',
        'iPhone 18 Pro 1TB',
        'iPhone 18 Pro 2TB',
        'iPhone 18 Pro Max 256G',
        'iPhone 18 Pro Max 512G',
        'iPhone 18 Pro Max 1TB',
        'iPhone 18 Pro Max 2TB'
      ];

      for (const objectName of objectNames) {
        await dbRun(
          db,
          "INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          [category.id, objectName]
        );
        const object = await dbGet(
          db,
          "SELECT id FROM objects WHERE category_id = ? AND name = ?",
          [category.id, objectName]
        );
        if (!object) continue;

        await dbRun(
          db,
          "UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          [object.id]
        );

        for (const color of colors) {
          await dbRun(
            db,
            "INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            [object.id, color]
          );
          await dbRun(
            db,
            "UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE object_id = ? AND name = ?",
            [object.id, color]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-seed-iphone18-source-models-20260917', CURRENT_TIMESTAMP,
                   '主数据', 'create', 'iPhone 18 Pro / Pro Max', 'success', ?, ?,
                   '/master-data', 'business', 'business',
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              source: 'cshrich_iphone_backup',
              catalogCheckedAt: '2026-09-17',
              objects: objectNames,
              variants: colors,
              missingInSource: ['iPhone 18', 'iPhone 18 Plus', 'iPhone 18 Air']
            }),
            String(category.id)
          ]
        );
      }
    }
  },
  {
    id: '20260924_001_cshrich_electronics_catalog',
    name: 'Record CSHRich electronics top categories and weekly discovery task',
    run: async (db: any) => {
      await dbExec(db, `
        CREATE TABLE IF NOT EXISTS cshrich_catalog_categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          source_key TEXT NOT NULL,
          external_id TEXT NOT NULL,
          external_name TEXT NOT NULL,
          system_category_name TEXT NOT NULL,
          tracked INTEGER NOT NULL DEFAULT 1,
          skip_reason TEXT NOT NULL DEFAULT '',
          first_seen_at TEXT,
          last_seen_at TEXT,
          last_model_count INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (source_key, external_id)
        );
      `);

      for (const item of CSHRICH_SEEDED_TOP_CATEGORIES) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO cshrich_catalog_categories
            (source_key, external_id, external_name, system_category_name, tracked, skip_reason,
             first_seen_at, last_seen_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP,
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            CSHRICH_ELECTRONICS_SOURCE_KEY,
            item.externalId,
            item.externalName,
            item.systemCategoryName,
            item.tracked ? 1 : 0,
            item.skipReason
          ]
        );
        if (item.tracked && (await migrationTableExists(db, 'categories'))) {
          await dbRun(
            db,
            `INSERT OR IGNORE INTO categories (name, created_at, updated_at)
             VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [item.systemCategoryName]
          );
          await dbRun(
            db,
            `UPDATE categories
             SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP
             WHERE name = ?`,
            [item.systemCategoryName]
          );
        }
      }

      if (await migrationTableExists(db, 'task_center_tasks')) {
        await dbRun(
          db,
          `INSERT INTO task_center_tasks
            (task_key, name, domain, workspace, task_type, enabled, schedule_time,
             schedule_days, priority, config_json, last_status, last_message,
             created_at, updated_at)
           VALUES
            (
              'cshrich_electronics_price_update',
              '潮收汇电子产品价格更新',
              'price',
              'business',
              'cshrich_electronics_price_update',
              1,
              '18:20',
              'every_day',
              36,
              '{"mode":"sync","task_timeout_minutes":30}',
              'pending',
              '每天同步已记录的潮收汇顶层分类型号，并写入档口报价；苹果手机仍走原任务',
              CURRENT_TIMESTAMP,
              CURRENT_TIMESTAMP
            )
           ON CONFLICT(task_key) DO UPDATE SET
             name = excluded.name,
             domain = excluded.domain,
             workspace = excluded.workspace,
             task_type = excluded.task_type,
             enabled = excluded.enabled,
             schedule_days = excluded.schedule_days,
             priority = excluded.priority,
             config_json = excluded.config_json,
             updated_at = CURRENT_TIMESTAMP`
        );
        await dbRun(
          db,
          `INSERT INTO task_center_tasks
            (task_key, name, domain, workspace, task_type, enabled, schedule_time,
             schedule_days, priority, config_json, last_status, last_message,
             created_at, updated_at)
           VALUES
            (
              'cshrich_catalog_discover',
              '潮收汇电子产品分类周检',
              'price',
              'business',
              'cshrich_catalog_discover',
              1,
              '10:00',
              'weekly_sunday',
              37,
              '{"mode":"discover","task_timeout_minutes":15}',
              'pending',
              '每周日检查潮收汇是否出现新的顶层分类；新品类写入记录并建系统品类',
              CURRENT_TIMESTAMP,
              CURRENT_TIMESTAMP
            )
           ON CONFLICT(task_key) DO UPDATE SET
             name = excluded.name,
             domain = excluded.domain,
             workspace = excluded.workspace,
             task_type = excluded.task_type,
             enabled = excluded.enabled,
             schedule_days = excluded.schedule_days,
             priority = excluded.priority,
             config_json = excluded.config_json,
             updated_at = CURRENT_TIMESTAMP`
        );
      }
    }
  },
  {
    id: '20260924_002_category_tracking_mode',
    name: 'Add category tracking mode for active/observe whitelist',
    run: async (db: any) => {
      await ensureMigrationColumn(
        db,
        'categories',
        'tracking_mode',
        "TEXT NOT NULL DEFAULT 'active'"
      );
    }
  },
  {
    id: '20260924_003_seed_pass_on_liquidity_cases',
    name: 'Seed four pass-on cases: Pokemon 30th, Moutai Four Seasons, iPhone 18, sports cards',
    run: async (db: any) => {
      const freezeDate = '2026-09-24';
      const marker = `认知冻结日：${freezeDate}`;

      const findPatternId = async (name: string) => {
        const row = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id LIMIT 1`,
          [name]
        );
        if (!row) throw new Error(`Required behavior pattern is missing: ${name}`);
        return row.id;
      };

      const linkPatterns = async (
        caseId: number,
        links: Array<{ name: string; role: 'primary' | 'secondary' }>
      ) => {
        if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;
        for (const link of links) {
          await dbRun(
            db,
            `INSERT OR IGNORE INTO behavior_case_pattern_links
              (case_id, pattern_id, role, note, created_at, updated_at)
             VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [caseId, await findPatternId(link.name), link.role]
          );
        }
      };

      const seedObservation = async (spec: {
        auditKey: string;
        marketTitle: string;
        behaviorTitle: string;
        track: string;
        projectName: string;
        marketType: string;
        summary: string;
        shortLesson: string;
        background: string;
        marketStart: string;
        marketEvolution: string;
        turningPoints: string;
        laterOutcome: string;
        exposedProblem: string;
        extractedLesson: string;
        note: string;
        sourceNote: string;
        visibleInformation: string;
        pressureContext: string;
        actionTaken: string;
        result: string;
        outcomeType: 'ongoing' | 'unknown';
        selfResponse: string;
        learnToKeep: string;
        learnToAvoid: string;
        applicabilityBoundary: string;
        linkedRules: string[];
        pricingAnalysis: Record<string, unknown>;
        patterns: Array<{ name: string; role: 'primary' | 'secondary' }>;
      }) => {
        let marketReview: { id: number } | undefined;
        if (await migrationTableExists(db, 'market_reviews')) {
          marketReview = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM market_reviews
             WHERE is_deleted = 0 AND (title = ? OR project_name = ?)
             ORDER BY id LIMIT 1`,
            [spec.marketTitle, spec.projectName]
          );
          if (!marketReview) {
            await dbRun(
              db,
              `INSERT INTO market_reviews
                (title, track, project_name, review_date, market_type_preset,
                 market_type_custom, summary_conclusion, short_lesson, background,
                 market_start, market_evolution, key_turning_points, later_outcome,
                 exposed_problem, extracted_lesson, note, is_deleted, created_at, updated_at)
               VALUES (?, ?, ?, ?, '自定义', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                       0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [
                spec.marketTitle,
                spec.track,
                spec.projectName,
                freezeDate,
                spec.marketType,
                spec.summary,
                spec.shortLesson,
                spec.background,
                spec.marketStart,
                spec.marketEvolution,
                spec.turningPoints,
                spec.laterOutcome,
                spec.exposedProblem,
                spec.extractedLesson,
                spec.note
              ]
            );
            marketReview = await dbGet<{ id: number }>(
              db,
              `SELECT id FROM market_reviews WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
              [spec.marketTitle]
            );
          }
        }

        if (!(await migrationTableExists(db, 'behavior_cases'))) return;
        let behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_cases
           WHERE is_deleted = 0 AND (title = ? OR project_name = ?)
           ORDER BY id LIMIT 1`,
          [spec.behaviorTitle, spec.projectName]
        );
        if (!behaviorCase) {
          await dbRun(
            db,
            `INSERT INTO behavior_cases
              (title, origin_type, subject_alias, source_note, evidence_level, case_date,
               track, project_name, background, visible_information, pressure_context,
               action_taken, result, action_quality, outcome_type, evidence_role,
               self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
               linked_rule_refs_json, source_type, source_id, source_snapshot_json,
               pricing_analysis_json, note, is_deleted, created_at, updated_at)
             VALUES (?, 'self', ?, ?, 'first_hand', ?,
                     ?, ?, ?, ?, ?,
                     ?, ?, 'good', ?, 'boundary',
                     ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0,
                     CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              spec.behaviorTitle,
              '自己观察，未参与',
              spec.sourceNote,
              freezeDate,
              spec.track,
              spec.projectName,
              spec.background,
              spec.visibleInformation,
              spec.pressureContext,
              spec.actionTaken,
              spec.result,
              spec.outcomeType,
              spec.selfResponse,
              spec.learnToKeep,
              spec.learnToAvoid,
              spec.applicabilityBoundary,
              JSON.stringify(spec.linkedRules),
              marketReview ? 'market_review' : '',
              marketReview ? String(marketReview.id) : '',
              JSON.stringify({
                capturedBy: 'migration-20260924_003',
                sourceType: marketReview ? 'market_review' : '',
                sourceId: marketReview ? String(marketReview.id) : '',
                cognitionFrozenAt: freezeDate,
                participated: false,
                inventedPostMove: false
              }),
              JSON.stringify(spec.pricingAnalysis),
              spec.note
            ]
          );
          behaviorCase = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM behavior_cases WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
            [spec.behaviorTitle]
          );
        }
        if (behaviorCase) {
          await linkPatterns(behaviorCase.id, spec.patterns);
          if (await migrationTableExists(db, 'audit_logs')) {
            await dbRun(
              db,
              `INSERT OR IGNORE INTO audit_logs
                (id, timestamp, module, action, target, status, detail, entity_id,
                 path, domain, workspace, created_at, updated_at)
               VALUES (?, CURRENT_TIMESTAMP, '人因案例库', 'create', ?, 'success', ?, ?,
                       '/review/human-cases', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [
                `audit-human-case-${spec.auditKey}-20260924`,
                spec.behaviorTitle,
                JSON.stringify({
                  version: 'V0.1',
                  participated: false,
                  primaryPattern: spec.patterns[0]?.name
                }),
                String(behaviorCase.id)
              ]
            );
          }
        }
        if (marketReview && await migrationTableExists(db, 'audit_logs')) {
          await dbRun(
            db,
            `INSERT OR IGNORE INTO audit_logs
              (id, timestamp, module, action, target, status, detail, entity_id,
               path, domain, workspace, created_at, updated_at)
             VALUES (?, CURRENT_TIMESTAMP, '行情复盘', 'create', ?, 'success', ?, ?,
                     '/review/market', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              `audit-market-review-${spec.auditKey}-20260924`,
              spec.marketTitle,
              JSON.stringify({
                version: 'V0.1',
                cognitionFrozenAt: freezeDate,
                participated: false
              }),
              String(marketReview.id)
            ]
          );
        }
      };

      await seedObservation({
        auditKey: 'pokemon-30th',
        marketTitle: '2026 宝可梦30周年：当时没利润，后来起飞不倒推（V0.1）',
        behaviorTitle: '宝可梦30周年：不懂、实体不好跑，A仓都没开',
        track: '观察样本',
        projectName: '宝可梦30周年',
        marketType: '不懂不做 / 实体退出差 / 后来起飞不倒推',
        summary: '一开始接触时看着没利润，本人完全不懂，A仓都没开。当时想的是：这东西拿到实体，行情不好时跑都不好跑。后来起飞是后来的事，不能改写当时“不懂所以不干”。这东西倒是也不贵，但贵不贵替代不了懂不懂。',
        shortLesson: '不懂、退出差的实体不参与。后来起飞，只能证明市场后来变了，不能证明当时该开仓。',
        background: '一、当时看见什么\n\n接触宝可梦30周年时，盘面看起来没利润。本人对卡牌/周边圈层、出货渠道和玩家结构都不熟，A仓也没建。不补造成交价和库存量。本案例不新建系统品类，只留观察样本。',
        marketStart: '二、当时判断\n\n1. 看不懂利润从哪来，谁接、怎么出；\n2. 实体拿到手里，行情不好时不好变现；\n3. 价格不高也不能当成“亏得起所以可以瞎干”。',
        marketEvolution: '三、动作\n\n没有开A仓，没有参与。原因是不懂，不是已经预测它不会涨。',
        turningPoints: '四、后来发生了什么（分开记账）\n\n后来这波起飞了。起飞时点、幅度和成交结构未核验，不写入精确价格。这是后验行情，不是当时决策依据。',
        laterOutcome: '五、当前不能下的结论\n\n1. 不把后来起飞写成当时判断错了、当时该买；\n2. 不把“没参加”解释成踏空损失，也不解释成已经赚到了回避；\n3. 不因为后来涨了就去补课追高；\n4. 不把宝可梦做成系统品类或日常采价对象。',
        exposedProblem: '看不懂时，最大风险不是错过利润，而是行情一差就卡在实体上，货出不去。',
        extractedLesson: '能力圈和退出流动性先于题材。后来的暴涨只更新市场事实，不改写当时信息集。',
        note: `${marker}\n状态：V0.1\n本人立场：未参与，A仓未开。\n数据口径：现场观察，无本地报价序列。\n后续：起飞细节若要补，只新增带日期记录，不改写“当时不懂所以不干”。`,
        sourceNote: '本人当时接触过这波，但未建仓、未交易。后来起飞来自后续观察，未核验精确价格。',
        visibleInformation: '一开始看着没利润。后来市场起飞。没有本地档口报价可核对。',
        pressureContext: '后来涨了，容易让人后悔“当时那么便宜怎么不拿”。便宜和懂是两件事。',
        actionTaken: '没有开A仓，没有干。原因是完全不懂，并且判断实体行情不好时不好跑。',
        result: '后来起飞了。本人没有仓位，个人盈亏不存在。案例记下“不懂不做”，不把起飞写成卖飞。',
        outcomeType: 'unknown',
        selfResponse: '看不懂就不进。实体货在弱市里退出很差，这比“贵不贵”更重要。后来涨了也不追。',
        learnToKeep: '先问自己懂不懂、不好跑时怎么出。不懂就保持零仓。',
        learnToAvoid: '避免用后来的起飞证明当时该干；避免因为“又不贵”降低懂的门槛；避免在不懂的圈层里为了不踏空去补货。',
        applicabilityBoundary: '适用于看不懂、退出靠实体流通的卡牌和周边。不适用于自己本来就有出货渠道、能当通货周转的品种。也不把本案例当成宝可梦日常跟踪的开工指令。',
        linkedRules: [
          '不懂、退出差的实体/卡牌不参与',
          '后来起飞不能倒推当时该开仓',
          '不贵替代不了懂'
        ],
        pricingAnalysis: {
          basePriceLabel: '当时未见稳定利润，无本地报价',
          basePrice: null,
          observedPriceLabel: '后来起飞（幅度未核验）',
          observedPriceLow: null,
          observedPriceHigh: null,
          priceSignalType: 'unconfirmed',
          conditionStack: ['30周年题材', '当时看似无利润', '实体持货', '后来起飞'],
          buyerBreadth: 'unknown',
          keyBuyerDependency: 'unknown',
          exitLiquidity: 'thin',
          verificationNote: '无本地价格序列。起飞是用户后验观察，不写入具体价，避免把传闻报价当成成交。'
        },
        patterns: [
          { name: '主动放弃与纪律优先', role: 'primary' },
          { name: '没有退出机制', role: 'secondary' },
          { name: '研究与推演停在表层', role: 'secondary' }
        ]
      });

      await seedObservation({
        auditKey: 'moutai-four-seasons',
        marketTitle: '2026 茅台四季：不信限量，持续放货后破发（V0.1）',
        behaviorTitle: '茅台四季：复刻不了70周年，弱市里持续放就破发',
        track: '观察样本',
        projectName: '茅台四季',
        marketType: '弱市发售 / 官方限量不可信 / 持续放货破发',
        summary: '官方没说限量；就算说了本人也不信。茅台整体行情本来就弱。发售当天有档口按一套加五六百兜底收，一套4瓶。随后这两天继续放货，破发了。当时判断是：这东西不好看，也不是限定限量，复刻不了70周年。',
        shortLesson: '弱市里，发售日有人加价兜底，不等于有承接。官方限量不信。能持续放货的，稀缺叙事失效。',
        background: '一、当时看见什么\n\n茅台整体行情偏弱。四季这套官方没有给出可信的限量口径；本人对官方限量声明默认不信。外观也不构成硬题材。价格只记用户看到的档口行为：发售当日一套加五六百兜底收，一套4瓶。没有本地生意库报价，不编发行价和破发后的绝对价。',
        marketStart: '二、当时判断\n\n复刻不了70周年。原因很具体：不好看，也不是限定限量。弱市里更不该把发售日溢价当成趋势。',
        marketEvolution: '三、发售日与随后供给\n\n发售当天出现档口兜底：一套加五六百收，计价单位是4瓶一套，不是单瓶。这只证明发售日有人愿意给这个加价，不证明后面还能出。随后两天继续放货，盘面破发。破发幅度未核验。',
        turningPoints: '四、动作\n\n按“复刻不了70周年”这个判断，没有参与抢发售、也没有按档口加价去接。不是事后看到破发才说自己早就空仓。',
        laterOutcome: '五、当前不能下的结论\n\n1. 破发只说明持续放货打穿了发售日加价，不证明当时已经精确预测到破发时点和幅度；\n2. 不把发售日+500～600写成真实成交中枢；\n3. 不把70周年的溢价公式套到以后每一套茅台文创上；\n4. 官方以后若补口限量，仍然先看能不能持续放货。',
        exposedProblem: '发售日兜底价最容易被误读成“有人托底所以安全”。托底只对当时那一单有效。货还在放，托底就会撤。',
        extractedLesson: '酒类文创先看供给能不能停，再看纪年、颜值、官方口径。弱市加持续放货，发售日加价很快失效。',
        note: `${marker}\n状态：V0.1\n本人立场：未参与。\n数据口径：发售日档口一套加五六百为用户观察；破发为随后两天持续放货后的盘面事实，绝对价未录入。\n后续：若补发行价或破发后成交，只新增带日期记录。`,
        sourceNote: '发售日档口一套加五六百兜底、随后持续放货破发，来自本人观察。未核验绝对发行价和破发后成交价。',
        visibleInformation: '官方未给出可信限量。发售当日档口一套（4瓶）加五六百兜底收。随后两天继续放货，破发。',
        pressureContext: '发售日有人加价收，容易让人觉得“开盘就有利润”。弱市里这利润只存在于货还没放完之前。',
        actionTaken: '判断复刻不了70周年，没有参与。依据是不好看、不是限定限量，加上茅台整体行情弱。',
        result: '随后持续放货，破发。这验证了“稀缺叙事撑不住”，但不把破发幅度写成当时已算准。',
        outcomeType: 'ongoing',
        selfResponse: '官方限量默认不信。发售日加价只记为瞬时买盘。能持续放货就按补货结构处理，不按70周年复刻。',
        learnToKeep: '把“能不能停货”放在颜值、纪年和官方口径前面。弱市发售先看供给。',
        learnToAvoid: '避免把70周年溢价复制到下一套茅台；避免把发售日档口兜底当成全程地板；避免在官方说限量时直接信。',
        applicabilityBoundary: '适用于弱市酒类文创、官方口径含糊、发售后仍能连续放货的品种。不适用于已经核实停产、流通极窄、退出路径清楚的真限量。',
        linkedRules: [
          '官方限量默认不信，先看能不能持续放货',
          '发售日加价兜底不是全程地板',
          '不能拿70周年公式套下一套茅台'
        ],
        pricingAnalysis: {
          basePriceLabel: '官方套装发行价（未录入）',
          basePrice: null,
          observedPriceLabel: '发售当日档口一套加价兜底（一套4瓶）',
          observedPriceLow: 500,
          observedPriceHigh: 600,
          priceSignalType: 'bid',
          conditionStack: ['茅台弱市', '四季套装', '一套4瓶', '发售日档口加价', '随后持续放货', '破发'],
          buyerBreadth: 'concentrated',
          keyBuyerDependency: 'high',
          exitLiquidity: 'limited',
          verificationNote: '500～600是相对发行价的一套加价，不是套装绝对价，也不是确认成交。破发后的绝对价未核验。'
        },
        patterns: [
          { name: '主动放弃与纪律优先', role: 'primary' },
          { name: '补货结构反转', role: 'secondary' },
          { name: '弱市集中放量', role: 'secondary' },
          { name: '运营制造稀缺', role: 'secondary' }
        ]
      });

      await seedObservation({
        auditKey: 'iphone-18-launch',
        marketTitle: '2026 iPhone 18：复制不了17，发货节奏决定赚不赚（进行中 V0.1）',
        behaviorTitle: 'iPhone 18：外观升级不大、资金占用大，发货慢就反撸',
        track: '苹果手机',
        projectName: 'iPhone 18系列',
        marketType: '换代复制失败风险 / 资金占用 / 发货节奏 / 进行中',
        summary: '一开始不太看好18能复制去年17的行情。对比17，外观升级不大，占用资金还大。原价抢到且发货快，才有周转利润；发货慢了就会反撸。截至2026-09-24不写这轮已经成功或已经失败。',
        shortLesson: '换代溢价不能按上一代自动续上。资金重的工业品，利润看发货和退出速度，不看发布会情绪。',
        background: '一、当时判断\n\n18对17外观升级不大，难再走一遍17那种换代差价。单台资金占用明显高于普通标的，压货成本高。本人立场是不太看好复制17，不是已经判断18一定跌。',
        marketStart: '二、赚钱条件（当时就成立，不事后补）\n\n原价抢到、发货快：有可能赚一截周转。\n发货慢：货压在路上或手里，二级一松就反撸。\n所以这不是“看涨18”，是“只接受快进快出，不接受压货”。',
        marketEvolution: '三、本地档口价（价格数据截止2026-09-23，冻结日2026-09-24）\n\n只使用本地生意库苹果手机档口报价，当前源为潮收汇，不是官方零售价，也不是本人成交。\n\niPhone 18 Pro 256G：9月17日约10050元；9月21–22日约9980元；9月23日黑色/红色9850元，蓝色/银色9980元。\n这是一周内小幅回落，只能说明还没有出现17那种明显换代溢价，不能写成已经完成反撸，也不能写成已经证伪全部机会。',
        turningPoints: '四、动作\n\n不按“17能炒，18也能炒”去铺货。若参与，只接受原价、快发货的周转；不接受慢发货压仓。本V0.1不把具体成交写成已做或已赚。',
        laterOutcome: '五、当前不能下的结论\n\n1. 不确认18后来一定没有17的行情；\n2. 不把9月17–23日从10050到9850的回落写成趋势破位；\n3. 不把“不太看好”事后改成“早就知道会跌”；\n4. 发货快的原价单是否真能赚，等实际周转记录再补，不在V0.1里写盈亏。',
        exposedProblem: '换代叙事会让人用上一代利润表给下一代铺货。外观变化小、资金占用大时，发货慢会把普通波动变成反撸。',
        extractedLesson: '工业品换代先比外观和资金占用，再比情绪。利润来自发货速度，不来自“去年就是这样”。',
        note: `${marker}\n状态：进行中 V0.1\n价格数据截止日：2026-09-23\n数据口径：本地生意库苹果手机档口报价（潮收汇）。\n本人立场：不看好复制17；未把慢发货压货当成可做。后续行情由用户自行更新。`,
        sourceNote: '判断来自本人。价格取本地档口报价，截止2026-09-23。发货快慢对利润的影响是规则，不是已核验的一批成交。',
        visibleInformation: '18对17外观升级不大。18 Pro 256G档口价9/17约10050元，9/23约9850–9980元。资金占用大。',
        pressureContext: '17做过一轮，市场会默认18还能做。发布和现货之间的空档，最容易把预计利润当成已经到手。',
        actionTaken: '不按复制17去铺货。只把“原价且发货快”当成可能的周转条件；发货慢按反撸处理。',
        result: '截至2026-09-24，本地档口价小幅走低，未见17那种换代大溢价。后期仍未知，保持进行中。',
        outcomeType: 'ongoing',
        selfResponse: '上一代赚钱，不能自动授权下一代铺货。资金重就更要看发货。看不清复制路径，就不做重仓压货。',
        learnToKeep: '把发货速度写成18的硬条件：快才可能有利润，慢就按反撸。',
        learnToAvoid: '避免用17的行情模板给18加杠杆或压货；避免把发布会情绪折进还没到手的货。',
        applicabilityBoundary: '适用于换代电子产品、单台资金重、利润依赖发货和二级周转的品种。不适用于已经形成稳定折价通货、快出快进且不加杠杆的常规摊货。',
        linkedRules: [
          '换代溢价不能按上一代自动续上',
          '原价快发货才可能有利润，发货慢按反撸',
          '资金占用大时，看不清就不压货'
        ],
        pricingAnalysis: {
          basePriceLabel: 'iPhone 18 Pro 256G 本地档口价（2026-09-17）',
          basePrice: 10050,
          observedPriceLabel: 'iPhone 18 Pro 256G 本地档口报价带（2026-09-17至09-23）',
          observedPriceLow: 9850,
          observedPriceHigh: 10050,
          priceSignalType: 'market_reference',
          conditionStack: ['对比17外观升级不大', '资金占用大', '原价抢货', '发货快慢', '不复制17行情'],
          buyerBreadth: 'concentrated',
          keyBuyerDependency: 'medium',
          exitLiquidity: 'limited',
          verificationNote: '档口价不是成交。9/23黑/红9850、蓝/银9980。一周回落约70–200元，不写成已经反撸。官方零售价未写入。'
        },
        patterns: [
          { name: '主动放弃与纪律优先', role: 'primary' },
          { name: '过度下注', role: 'secondary' },
          { name: '抢跑/没有等待', role: 'secondary' }
        ]
      });

      await seedObservation({
        auditKey: 'sports-cards',
        marketTitle: '球星卡：不懂就不炒，没有原价抽兜底就路过（V0.1）',
        behaviorTitle: '球星卡：真不懂，有人兜底原价抽可以看，参与炒作就算了',
        track: '观察样本',
        projectName: '球星卡',
        marketType: '不懂不做 / 卡片退出差 / 原价抽可看炒作不参与',
        summary: '球星卡同样不懂。如果有人兜底原价抽，可以当抽卡游戏看一眼；参与炒作就算了。卡片类和实体周边一样，行情不好时跑都不好跑。',
        shortLesson: '不懂的卡牌不参与炒作。只有明确的原价抽兜底，才是可观察的游戏，不是可加仓的生意。',
        background: '一、当时看见什么\n\n圈层、球员溢价、评级和出货路径本人都不熟。没有本地报价序列。本案例不新建系统品类。',
        marketStart: '二、当时判断\n\n和宝可梦是同一条纪律：卡片在弱市里退出很差。看不懂价格是谁给的，就不能当生意做。',
        marketEvolution: '三、唯一可看的条件\n\n如果有人按原价兜底抽，风险边界清楚，最多把它当抽卡，不当行情。没有这个兜底，参与炒作就是在不明买盘里加库存。',
        turningPoints: '四、动作\n\n没有参与炒作。',
        laterOutcome: '五、当前不能下的结论\n\n1. 不评价某系列后来涨了或跌了；\n2. 不把“有人原价抽”推广成“这个盘子有深度”；\n3. 不因为个别球星卡大涨就补课追入。',
        exposedProblem: '卡牌弱市时连变现入口都少，比“看错方向”更致命。',
        extractedLesson: '能力圈外的卡牌，默认路过。原价抽兜底只定义游戏，不定义市场。',
        note: `${marker}\n状态：V0.1\n本人立场：未参与炒作。\n数据口径：无本地价格。与宝可梦30周年共用“不懂+退出差就不做”。`,
        sourceNote: '本人对球星卡圈层不熟，未参与炒作。原价抽兜底是可观察条件，不是已核对的某次活动。',
        visibleInformation: '没有稳定可核对的本地报价。可见条件只有：若有人兜底原价抽，风险边界才清楚。',
        pressureContext: '别人赚钱时，最容易把抽卡和炒作混成一件事。',
        actionTaken: '不参与炒作。有原价抽兜底可以看，没有就不碰。',
        result: '保持零仓。后续某系列涨跌不改写这条纪律。',
        outcomeType: 'unknown',
        selfResponse: '卡片不好跑，就不在不懂的盘子里加库存。原价抽是游戏，炒作是另一回事。',
        learnToKeep: '先问退出：行情不好时这张卡卖给谁。卖不掉就默认不碰。',
        learnToAvoid: '避免把原价抽的安全感带进二级炒作；避免因为个别卡暴涨就认为自己看懂了。',
        applicabilityBoundary: '适用于能力圈外的卡牌、抽卡和评级周边。不适用于本人本来就有稳定出货渠道、按通货周转的品种。',
        linkedRules: [
          '不懂、退出差的实体/卡牌不参与',
          '有人兜底原价抽只是游戏，不是炒作许可',
          '卡片弱市时跑都不好跑'
        ],
        pricingAnalysis: {
          basePriceLabel: '无本地发行价',
          basePrice: null,
          observedPriceLabel: '无本地二级报价',
          observedPriceLow: null,
          observedPriceHigh: null,
          priceSignalType: 'unconfirmed',
          conditionStack: ['圈层不懂', '卡片退出差', '原价抽兜底可看', '炒作不参与'],
          buyerBreadth: 'unknown',
          keyBuyerDependency: 'high',
          exitLiquidity: 'thin',
          verificationNote: '无价格序列。原价抽兜底未绑定具体场次，只作为参与边界，不作为已发生成交。'
        },
        patterns: [
          { name: '主动放弃与纪律优先', role: 'primary' },
          { name: '没有退出机制', role: 'secondary' },
          { name: '研究与推演停在表层', role: 'secondary' }
        ]
      });
    }
  },
  {
    id: '20260926_001_seed_crybaby_gulu_disney_collab',
    name: 'Seed Crybaby Gulu/Lianxia and Disney collab catalog plus portraits',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const freezeDate = '2026-09-26';
      const freezeMarker = `认知冻结日：${freezeDate}`;
      const categoryName = '泡泡玛特';
      const disneyObject = '迪士尼联名';

      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );

      const ensureObject = async (name: string) => {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [category.id, name]
        );
        const object = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, name]
        );
        if (!object) throw new Error(`Failed to ensure object ${name}`);
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [object.id]
        );
        return object;
      };

      const ensureVariant = async (objectId: number, name: string) => {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [objectId, name]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [objectId, name]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${name}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );
        return variant;
      };

      const existingCrybaby = await dbGet<{ id: number; name: string }>(
        db,
        "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
        [category.id, '哭娃']
      );
      const existingTears = await dbGet<{ id: number; name: string }>(
        db,
        "SELECT id, name FROM objects WHERE category_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0",
        [category.id, '眼泪工厂']
      );
      const tears = existingCrybaby || existingTears || await ensureObject('哭娃');
      const disney = await ensureObject(disneyObject);
      const gulu = await ensureVariant(tears.id, '咕噜咕噜');
      const lianxia = await ensureVariant(tears.id, '恋夏一族');
      const chipDale = await ensureVariant(disney.id, '奇奇和蒂蒂');
      const donald = await ensureVariant(disney.id, '唐老鸭的歌唱');

      const seedOriginalPrice = async (input: {
        object: { id: number; name: string };
        variant: { id: number; name: string };
        price: number;
        effectiveDate: string;
        reason: string;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'original_price_records'))) return;
        const existing = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM original_price_records
           WHERE category_id = ?
             AND object_id = ?
             AND COALESCE(variant_id, 0) = ?
             AND original_price = ?
             AND effective_date = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [category.id, input.object.id, input.variant.id, input.price, input.effectiveDate]
        );
        if (existing) return;
        await dbRun(
          db,
          `INSERT INTO original_price_records
            (category_id, category_name, object_id, object_name, variant_id, variant_name,
             original_price, effective_date, source, reason, note, is_deleted, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            category.id,
            categoryName,
            input.object.id,
            input.object.name,
            input.variant.id,
            input.variant.name,
            input.price,
            input.effectiveDate,
            '用户口述',
            input.reason,
            input.note
          ]
        );
      };

      await seedOriginalPrice({
        object: tears,
        variant: gulu,
        price: 129,
        effectiveDate: '2025-10-01',
        reason: '哭娃二代官方原价',
        note: `${freezeMarker}。25年10月推出，日期按月份锚，不补造具体发售日。`
      });
      await seedOriginalPrice({
        object: tears,
        variant: lianxia,
        price: 129,
        effectiveDate: '2025-10-01',
        reason: '哭娃二代同口径官方原价',
        note: `${freezeMarker}。原价129按哭娃二代系列口径记录；恋夏一族单品回收价未单独口述，不把134写到它头上。`
      });
      await seedOriginalPrice({
        object: disney,
        variant: chipDale,
        price: 179,
        effectiveDate: '2025-03-01',
        reason: '迪士尼联名端盒单盒官方原价',
        note: `${freezeMarker}。25年3月发行，日期按月份锚；一端6个，原价179是单盒不是整端。`
      });
      await seedOriginalPrice({
        object: disney,
        variant: donald,
        price: 179,
        effectiveDate: '2025-03-01',
        reason: '迪士尼联名端盒单盒官方原价',
        note: `${freezeMarker}。25年3月发行，日期按月份锚；一端6个，原价179是单盒不是整端。`
      });

      const seedProfile = async (input: {
        objectName: string;
        variantName: string;
        businessStyle: string;
        operationScene: string;
        supplyMode: string;
        salesMode: string;
        pricePattern: string;
        riskPoints: string;
        operatingDiscipline: string;
        dataCaliber: string;
        experienceNotes: string;
        decisionNotes: string;
        extra: Record<string, unknown>;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'category_profiles'))) return;
        const existing = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ?
             AND COALESCE(variant_name, '') = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [categoryName, input.objectName, input.variantName]
        );
        if (existing) return;
        await dbRun(
          db,
          `INSERT INTO category_profiles
            (category_id, category_name, object_name, variant_name, business_style, operation_scene,
             supply_mode, sales_mode, price_pattern, risk_points, operating_discipline, data_caliber,
             experience_notes, decision_notes, extra_json, status, note, is_deleted, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            category.id,
            categoryName,
            input.objectName,
            input.variantName,
            input.businessStyle,
            input.operationScene,
            input.supplyMode,
            input.salesMode,
            input.pricePattern,
            input.riskPoints,
            input.operatingDiscipline,
            input.dataCaliber,
            input.experienceNotes,
            input.decisionNotes,
            JSON.stringify(input.extra),
            input.note
          ]
        );
      };

      await seedProfile({
        objectName: tears.name,
        variantName: '咕噜咕噜',
        businessStyle: 'mixed',
        operationScene: 'online_offline',
        supplyMode: '哭娃二代。25年10月推出，先预售；年后炒了一段后官方加大放货。截止2026-09-26，线上基本放开卖，覆盖小程序、直播间，线下部分机器也有。还没补死：不是线上线下长期随处可买、持续数月的通货补。大概率后续会像一代哭哭兔一样停一段时间，因为官方还要产别的。持续跟踪补货，不把当前放开卖写成已经补死。',
        salesMode: '没破发就证明有承接、有硬度，也好卖。原价129，截止今天回收大约134。端盒里照样有爆款有雷款，出货看单款热度和整端消化，不把整端硬度写成每个盒子都好卖。',
        pricePattern: '先预售炒作，再官方放货。当前回收仍在原价上方，说明放货加大后真实需求还接得住。后续若转成通货补，原价附近保护力会下降；若停补，再重新看稀缺。不把后续停产或破发写进当前判断。',
        riskPoints: '最大风险是官方继续加大放货，从“放开卖但没补死”滑成通货补。一代哭哭兔就是先热再放再停的路径，二代可能重复。端盒爆款/雷款分化，整端看起来硬也可能被雷款拖。不要用当前134反推以后还能炒。',
        operatingDiscipline: '当前只定义为有承接的二代跟踪仓，不是追炒许可。先看补货有没有停、回收能不能稳在原价附近。没破发=有人接，可以卖；一旦变成长期随处可买，按供给结构反转处理，不再用“还没补死”护航。价格记录备注持续记补货渠道。',
        dataCaliber: '原价129、回收约134是2026-09-26用户口述，不是千岛自动价。发售按2025-10月份锚。补货观察看小程序、直播间、线下机器是否继续有货，以及之后会不会停。不向价格历史补写虚构日线。',
        experienceNotes: `${freezeMarker}。咕噜咕噜是哭娃二代，不是一代哭哭兔。一代的经验只用来提醒“热完会停一段时间”，不把一代价格套到二代。当前硬度来自还没补死、回收仍高于原价，不来自高溢价。`,
        decisionNotes: '决策时先问三件事：还在不在放货、回收还在不在原价上方、有没有变成通货补。没破发可以当成承接信号；破发以后再看是阶段性放量还是补死。不把后续停产写成已经发生。',
        extra: {
          series: 'crybaby_gen2',
          cognition_frozen_at: freezeDate,
          retail_price: 129,
          recycle_price_as_of: { date: freezeDate, price: 134, caliber: 'user_oral' },
          replenishment: {
            started_as: 'preorder',
            as_of: freezeDate,
            channels: ['mini_program', 'livestream', 'some_offline_machines'],
            status: 'online_mostly_open_not_yet_currency_supply',
            likely_later: 'pause_like_gen1_crying_bunny'
          }
        },
        note: `${freezeMarker}。用户口述整理；持续跟踪补货，不改写后续结局。`
      });

      await seedProfile({
        objectName: tears.name,
        variantName: '恋夏一族',
        businessStyle: 'mixed',
        operationScene: 'online_offline',
        supplyMode: '哭娃二代系列里和咕噜咕噜并列的硬品。官方还没给它补死。补货节奏按二代系列一起看：先预售后放货，后续可能停一段时间，因为官方还要产别的。单品渠道细节未单独口述，不把咕噜咕噜的小程序/直播间/机器原样抄过来。',
        salesMode: '和咕噜咕噜一起被判断为很硬、好卖。没破发说明有承接。端盒同样有爆款有雷款。单品回收价未单独报，不把134记到恋夏一族。',
        pricePattern: '原价按哭娃二代口径129。当前系列判断是还没补死、仍有硬度。其它几个已经破发，所以没破发的才证明有人接。后续价格以实际回收/千岛为准，不补造日线。',
        riskPoints: '系列放货加大后，硬品也可能被带崩。单品证据比咕噜咕噜少，不要用系列硬度代替单款成交。若后续只补咕噜咕噜不补它，或反过来，要分开记。',
        operatingDiscipline: '先跟系列补货，再核单款回收有没有破发。没单独报价前，只当观察对象，不把咕噜咕噜的134当成它的底。',
        dataCaliber: '原价129是二代系列口径。回收价待核。认知冻结2026-09-26。',
        experienceNotes: `${freezeMarker}。恋夏一族和咕噜咕噜被放在同一硬度篮子里：还没补死。其它破发款用来对照，不把破发款的路径提前写到它头上。`,
        decisionNotes: '有系列硬度、缺单品盘口。计划草稿前先补回收价和补货渠道，不要直接套咕噜咕噜。',
        extra: {
          series: 'crybaby_gen2',
          cognition_frozen_at: freezeDate,
          retail_price: 129,
          recycle_price_as_of: { date: freezeDate, price: null, caliber: 'not_separately_quoted' },
          hardness_with: '咕噜咕噜'
        },
        note: `${freezeMarker}。系列硬度已口述，单品回收价留空。`
      });

      await seedProfile({
        objectName: disneyObject,
        variantName: '',
        businessStyle: 'mixed',
        operationScene: 'online_offline',
        supplyMode: '泡泡玛特迪士尼联名系列。25年3月发行，经历过大规模补货；截止2026-09-26官方不太补了。补过不等于现在还在通货补。',
        salesMode: '端盒逻辑：一端6个，有爆款有雷款。承接比哭娃二代略弱，毕竟发行更早。破发过，但不厉害。整端记得最低大约950。',
        pricePattern: '单盒原价179。一端6个原价合计1074，记得整端最低约950，大约一成出头的破发，所以说破发不厉害。现在官方不怎么补，价格要看存量消化，不把“以前补过”写成现在还在放。',
        riskPoints: '发行时间更早，真爱消耗和炒作热度都可能更弱。大规模补货已经发生过，结构不是纯稀缺。端盒爆款/雷款分化，整端950不能保证每个单款都有同样承接。950是记忆锚，日期和精确低点待核，不写入价格历史。',
        operatingDiscipline: '系列只观察承接和补货是否重新打开。破发不深不等于还能当硬品加仓。单款分开看奇奇和蒂蒂、唐老鸭的歌唱，不要用整端均价给雷款托底。',
        dataCaliber: '原价179、一端6个、整端最低约950、发行2025-03、当前官方不太补，均为2026-09-26用户口述。950不补造到日线。',
        experienceNotes: `${freezeMarker}。迪士尼联名和哭娃二代对照：二代还没补死、回收仍在原价上；迪士尼补过一轮、破发过但不深、现在停补，承接略弱。`,
        decisionNotes: '先看官方还补不补。不补时用整端950当历史压力记忆，不当时价。单款成交和爆款/雷款要分开。',
        extra: {
          series: 'popmart_disney_collab',
          cognition_frozen_at: freezeDate,
          retail_price: 179,
          box_size: 6,
          remembered_box_low: 950,
          released: '2025-03',
          replenishment_as_of: { date: freezeDate, status: 'previously_large_now_mostly_stopped' }
        },
        note: `${freezeMarker}。系列画像；单款另有对象画像。`
      });

      await seedProfile({
        objectName: disneyObject,
        variantName: '奇奇和蒂蒂',
        businessStyle: 'mixed',
        operationScene: 'online_offline',
        supplyMode: '挂在迪士尼联名下面。系列经历过大补，现在官方不怎么补。单款补货未单独口述。',
        salesMode: '端盒爆款/雷款之一，具体是爆是雷未点名。出货看单款热度，不拿整端950给它托底。',
        pricePattern: '单盒原价179。系列破发过但不深。单款回收/千岛价待核。',
        riskPoints: '联名热度比哭娃二代弱，发行更早。若是雷款，整端看起来还行也会卖不动。',
        operatingDiscipline: '先跟系列补货开关，再等单款盘口。没有单款回收价之前只观察。',
        dataCaliber: '沿用系列原价179和2025-03发行月。单款价格未口述。',
        experienceNotes: `${freezeMarker}。只确认它属于迪士尼联名端盒成员，不发明单款走势。`,
        decisionNotes: '无单款承接证据时，不把系列“破发不厉害”写成这款可做。',
        extra: {
          series: 'popmart_disney_collab',
          cognition_frozen_at: freezeDate,
          retail_price: 179,
          hit_or_dud: 'unknown'
        },
        note: `${freezeMarker}。单款盘口待补。`
      });

      await seedProfile({
        objectName: disneyObject,
        variantName: '唐老鸭的歌唱',
        businessStyle: 'mixed',
        operationScene: 'online_offline',
        supplyMode: '挂在迪士尼联名下面。系列经历过大补，现在官方不怎么补。单款补货未单独口述。',
        salesMode: '端盒爆款/雷款之一，具体是爆是雷未点名。出货看单款热度，不拿整端950给它托底。',
        pricePattern: '单盒原价179。系列破发过但不深。单款回收/千岛价待核。',
        riskPoints: '联名热度比哭娃二代弱，发行更早。若是雷款，整端看起来还行也会卖不动。',
        operatingDiscipline: '先跟系列补货开关，再等单款盘口。没有单款回收价之前只观察。',
        dataCaliber: '沿用系列原价179和2025-03发行月。单款价格未口述。',
        experienceNotes: `${freezeMarker}。只确认它属于迪士尼联名端盒成员，不发明单款走势。`,
        decisionNotes: '无单款承接证据时，不把系列“破发不厉害”写成这款可做。',
        extra: {
          series: 'popmart_disney_collab',
          cognition_frozen_at: freezeDate,
          retail_price: 179,
          hit_or_dud: 'unknown'
        },
        note: `${freezeMarker}。单款盘口待补。`
      });

      const seedArchive = async (input: {
        object: { id: number; name: string };
        variant?: { id: number; name: string };
        archiveName: string;
        positionLevel: string;
        judgment: string;
        rawDescription: string;
        issueInfo: string;
        themeDesign: string;
        tradingProcess: string;
        riskBasis: string;
        experienceNote: string;
        pendingQuestions: string;
        confidence: string;
        stages: Array<{
          name: string;
          time: string;
          type: string;
          summary: string;
          actionRule: string;
          evidence: string;
          sortOrder: number;
        }>;
      }) => {
        if (!(await migrationTableExists(db, 'product_archives'))) return;
        const existing = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM product_archives
           WHERE archive_name = ? AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [input.archiveName]
        );
        let archiveId = existing?.id;
        if (!archiveId) {
          await dbRun(
            db,
            `INSERT INTO product_archives
              (category_id, category_name, object_id, object_name, variant_id, variant_name,
               archive_name, position_level, one_sentence_judgment, raw_description,
               issue_info, theme_design, trading_process, risk_basis, experience_note,
               pending_questions, confidence, status, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              input.object.id,
              input.object.name,
              input.variant?.id || null,
              input.variant?.name || '',
              input.archiveName,
              input.positionLevel,
              input.judgment,
              input.rawDescription,
              input.issueInfo,
              input.themeDesign,
              input.tradingProcess,
              input.riskBasis,
              input.experienceNote,
              input.pendingQuestions,
              input.confidence,
              `${freezeMarker}。用户口述建档，后续只追加带日期变化，不改写V0.1。`
            ]
          );
          const created = await dbGet<{ id: number }>(
            db,
            'SELECT id FROM product_archives WHERE archive_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1',
            [input.archiveName]
          );
          archiveId = created?.id;
        }
        if (!archiveId || !(await migrationTableExists(db, 'product_archive_stages'))) return;
        for (const stage of input.stages) {
          const existingStage = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM product_archive_stages
             WHERE archive_id = ? AND stage_name = ? AND COALESCE(is_deleted, 0) = 0
             LIMIT 1`,
            [archiveId, stage.name]
          );
          if (existingStage) continue;
          await dbRun(
            db,
            `INSERT INTO product_archive_stages
              (archive_id, stage_name, time_text, stage_type, stage_summary, action_rule,
               evidence_note, confidence, sort_order, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'rough', ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              archiveId,
              stage.name,
              stage.time,
              stage.type,
              stage.summary,
              stage.actionRule,
              stage.evidence,
              stage.sortOrder,
              '不向价格历史补写虚构日期或精确价格。'
            ]
          );
        }
      };

      await seedArchive({
        object: tears,
        variant: gulu,
        archiveName: `${tears.name} / 咕噜咕噜`,
        positionLevel: 'watch',
        judgment: '二代还没补死，回收仍高于原价，持续跟踪补货，不追炒。',
        rawDescription: '哭娃二代。原价129，截止2026-09-26回收大约134。没破发=有承接、有硬度、也好卖。',
        issueInfo: '25年10月推出。先预售，年后炒过一轮，随后官方加大放货。今天线上基本放开卖：小程序、直播间都能买，线下部分机器也有。这还不是通货补——通货补要线上线下随处可买并持续至少一个月甚至数月。当前只定义为放开卖但没补死。',
        themeDesign: '眼泪工厂二代。一代哭哭兔的经验是热完会停一段时间，因为官方还要产别的；二代可能走同一条供给节奏，但不能把一代价格套过来。',
        tradingProcess: '线上小程序/直播间和部分线下机器都能看到货。出货看回收是否还在原价上方。端盒有爆款有雷款。',
        riskBasis: '供给如果继续加大，134这点溢价保护不住。一代停补是后话，现在不能写成已经停。',
        experienceNote: `${freezeMarker}。其它几个已经破发，咕噜咕噜还在原价上，这是当前硬度的证据。后续停补或补死都只追加带日期记录。`,
        pendingQuestions: '补货会不会停、会不会变成通货补、线下机器覆盖会不会扩大、回收134能不能稳住。我会持续跟踪补货并写在价格备注里。',
        confidence: 'rough',
        stages: [
          {
            name: '预售到年后炒作',
            time: '2025-10推出，年后到加大放货前',
            type: '预售 / 炒作',
            summary: '二代推出后先走预售，年后火过一段时间、炒过一段时间。具体高点没有留存，不补造。',
            actionRule: '炒作阶段的溢价不作当前依据。',
            evidence: '用户2026-09-26口述。无本地价格序列。',
            sortOrder: 1
          },
          {
            name: '官方加大放货但未补死',
            time: '加大放货后至2026-09-26',
            type: '放货 / 承接观察',
            summary: '从预售转到线上基本放开卖，小程序、直播间和部分线下机器有货。回收大约134，相对原价129没破发。',
            actionRule: '跟踪补货，不把放开卖当成通货补，也不把134写成买入许可。',
            evidence: '用户当天口述回收约134。未写入日线。',
            sortOrder: 2
          }
        ]
      });

      await seedArchive({
        object: tears,
        variant: lianxia,
        archiveName: `${tears.name} / 恋夏一族`,
        positionLevel: 'watch',
        judgment: '和咕噜咕噜一样还没补死、有硬度；单品回收价待核。',
        rawDescription: '哭娃二代硬品之一。原价按系列口径129。单品回收价用户没单独报。',
        issueInfo: '供给按二代系列看：还没补死，后续可能停一段时间。不要把咕噜咕噜的渠道细节直接算到它头上。',
        themeDesign: '眼泪工厂二代。',
        tradingProcess: '端盒有爆款有雷款。没破发才证明有承接。',
        riskBasis: '单品盘口不足，系列硬度不能代替成交。',
        experienceNote: `${freezeMarker}。和咕噜咕噜放在同一硬度篮子；其它破发款只作对照。`,
        pendingQuestions: '单品回收价、补货渠道、是否比咕噜咕噜更早或更晚停补。',
        confidence: 'rough',
        stages: [
          {
            name: '二代硬品观察',
            time: '至2026-09-26',
            type: '系列硬度 / 单品待核',
            summary: '用户把它和咕噜咕噜一起判断为很硬、还没补死。缺少单独回收价。',
            actionRule: '先观察，补齐回收价再谈计划。',
            evidence: '用户口述系列判断。',
            sortOrder: 1
          }
        ]
      });

      await seedArchive({
        object: disney,
        archiveName: '迪士尼联名',
        positionLevel: 'watch',
        judgment: '补过一轮、破发不深、现在不太补，承接比哭娃二代弱。',
        rawDescription: '原价179，一端6个。25年3月发行。整端记得最低约950。',
        issueInfo: '经历过大规模补货，现在官方不怎么补。以前大补不等于通货补还在继续。',
        themeDesign: '迪士尼联名端盒。有爆款有雷款。',
        tradingProcess: '系列承接略弱。单款奇奇和蒂蒂、唐老鸭的歌唱要分开看。',
        riskBasis: '950是记忆低点，日期待核，不写入价格历史。破发不厉害只说明没被打穿，不说明现在好做。',
        experienceNote: `${freezeMarker}。对照哭娃二代：那边还没补死且未破发；这边补过、破发过、现在停补。`,
        pendingQuestions: '当前整端/单款回收价、官方是否会再补、950出现的大致时间。',
        confidence: 'rough',
        stages: [
          {
            name: '发行后大规模补货',
            time: '2025-03发行后，具体大补日期待核',
            type: '大规模补货',
            summary: '系列经历过大规模补货，并出现过破发，但整端记得最低大约950，相对6×179并不深。',
            actionRule: '大补阶段的破发只作记忆，不当时价。',
            evidence: '用户记忆整端最低约950。无本地价格序列。',
            sortOrder: 1
          },
          {
            name: '官方不怎么补货',
            time: '至2026-09-26',
            type: '停补观察',
            summary: '现在官方也不怎么补了。承接略弱，因为已经是25年3月的货。',
            actionRule: '停补后看存量消化和单款热度，不自动升级成硬品。',
            evidence: '用户2026-09-26口述当前供给。',
            sortOrder: 2
          }
        ]
      });

      if (await migrationTableExists(db, 'category_profiles')) {
        const parent = await dbGet<{ id: number; experience_notes: string; decision_notes: string }>(
          db,
          `SELECT id, experience_notes, decision_notes
           FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ''
             AND COALESCE(variant_name, '') = ''
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
           LIMIT 1`,
          [categoryName]
        );
        if (parent) {
          await dbRun(
            db,
            `UPDATE category_profiles
             SET experience_notes = ?,
                 decision_notes = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                parent.experience_notes,
                '2026-09-26补充哭娃二代和迪士尼联名',
                '2026-09-26补充哭娃二代和迪士尼联名：眼泪工厂下跟踪咕噜咕噜、恋夏一族；泡泡玛特下新增对象迪士尼联名，单款奇奇和蒂蒂、唐老鸭的歌唱。咕噜咕噜原价129、回收约134，还没补死；迪士尼原价179、一端6个、记得整端最低约950，补过但现在不太补，承接略弱。没破发证明有承接，端盒仍有爆款有雷款。'
              ),
              appendOnce(
                parent.decision_notes,
                '哭娃二代先看还没补死',
                '哭娃二代先看还没补死、回收还在不在原价上方；迪士尼联名先看官方还补不补、整端破发深不深。都不要用系列均价给雷款托底。'
              ),
              parent.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id, path, domain, workspace, created_at, updated_at)
           VALUES ('audit-popmart-crybaby-disney-20260926', CURRENT_TIMESTAMP,
                   '品类画像', 'create', ?, 'success', ?, '20260926_001',
                   '/risk-control/category-profiles', 'business', 'business',
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            '泡泡玛特 / 哭娃 / 咕噜咕噜、恋夏一族；迪士尼联名 / 奇奇和蒂蒂、唐老鸭的歌唱',
            JSON.stringify({
              cognitionFrozenAt: freezeDate,
              catalog: ['咕噜咕噜', '恋夏一族', '迪士尼联名', '奇奇和蒂蒂', '唐老鸭的歌唱']
            })
          ]
        );
      }
    }
  },
  {
    id: '20260926_002_rename_crybaby_and_seed_qiandao_spus',
    name: 'Rename 眼泪工厂 to 哭娃 and enable Qiandao SPUs for Gulu/Lianxia/Disney plush',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;

      const category = await dbGet<{ id: number; name: string }>(
        db,
        "SELECT id, name FROM categories WHERE name = ? AND COALESCE(is_archived, 0) = 0",
        ['泡泡玛特']
      );
      if (!category) return;

      const tears = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, '眼泪工厂']
      );
      let crybaby = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, '哭娃']
      );

      if (tears && !crybaby) {
        await dbRun(
          db,
          'UPDATE objects SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          ['哭娃', tears.id]
        );
        crybaby = { id: tears.id, name: '哭娃' };
      } else if (tears && crybaby && tears.id !== crybaby.id) {
        const tearsVariants = await dbAll<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND COALESCE(is_archived, 0) = 0',
          [tears.id]
        );
        for (const variant of tearsVariants) {
          const clash = await dbGet<{ id: number }>(
            db,
            'SELECT id FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0',
            [crybaby.id, variant.name]
          );
          if (clash) {
            await dbRun(
              db,
              `UPDATE variants
               SET is_archived = 1,
                   archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [variant.id]
            );
            continue;
          }
          await dbRun(
            db,
            'UPDATE variants SET object_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [crybaby.id, variant.id]
          );
        }
        for (const tableName of ['source_mappings', 'original_price_records', 'product_archives', 'follows', 'watchlist_items']) {
          if (!(await migrationTableExists(db, tableName))) continue;
          const columns = await dbAll<{ name: string }>(db, `PRAGMA table_info(${quoteMigrationIdentifier(tableName)})`);
          if (!columns.some((column) => column.name === 'object_id')) continue;
          await dbRun(
            db,
            `UPDATE ${quoteMigrationIdentifier(tableName)} SET object_id = ? WHERE object_id = ?`,
            [crybaby.id, tears.id]
          );
        }
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 1, archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [tears.id]
        );
      }

      const tableHasColumn = async (tableName: string, columnName: string) => {
        if (!(await migrationTableExists(db, tableName))) return false;
        const columns = await dbAll<{ name: string }>(
          db,
          `PRAGMA table_info(${quoteMigrationIdentifier(tableName)})`
        );
        return columns.some((column) => column.name === columnName);
      };

      const renameObjectNameColumn = async (tableName: string, columnName: string) => {
        if (!(await tableHasColumn(tableName, columnName))) return;
        await dbRun(
          db,
          `UPDATE ${quoteMigrationIdentifier(tableName)}
           SET ${quoteMigrationIdentifier(columnName)} = ?
           WHERE ${quoteMigrationIdentifier(columnName)} = ?`,
          ['哭娃', '眼泪工厂']
        );
      };

      await renameObjectNameColumn('price_records', 'object_name');
      await renameObjectNameColumn('buying_plans', 'object_name');
      await renameObjectNameColumn('selling_plans', 'object_name');
      await renameObjectNameColumn('positions', 'object_name');
      await renameObjectNameColumn('follows', 'object_name');
      await renameObjectNameColumn('original_price_records', 'object_name');
      await renameObjectNameColumn('annual_plan_items', 'object_name');
      await renameObjectNameColumn('ended_positions', 'object_name');
      await renameObjectNameColumn('sell_records', 'object_name');
      await renameObjectNameColumn('abnormal_monitor_reads', 'object_name');
      await renameObjectNameColumn('risk_reviews', 'object_name');
      await renameObjectNameColumn('risk_check_records', 'object_name');
      await renameObjectNameColumn('speculation_cycle_records', 'object_name');
      await renameObjectNameColumn('source_mappings', 'object_name');
      await renameObjectNameColumn('category_profiles', 'object_name');
      await renameObjectNameColumn('product_archives', 'object_name');
      await renameObjectNameColumn('market_book_snapshots', 'object_name');
      await renameObjectNameColumn('market_trades', 'object_name');
      await renameObjectNameColumn('event_records', 'related_object');
      await renameObjectNameColumn('rejected_opportunities', 'related_object');

      if (await tableHasColumn('product_archives', 'archive_name')) {
        await dbRun(
          db,
          `UPDATE product_archives
           SET archive_name = REPLACE(archive_name, '眼泪工厂 /', '哭娃 /')
           WHERE archive_name LIKE '眼泪工厂 /%'`
        );
      }

      if (!(await migrationTableExists(db, 'source_mappings')) || !(await migrationTableExists(db, 'variants'))) {
        return;
      }

      const disney = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, '迪士尼联名']
      );

      const findVariant = async (objectId: number | undefined, name: string) => {
        if (!objectId) return undefined;
        return dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0',
          [objectId, name]
        );
      };

      const cryingBunny = await findVariant(crybaby?.id, '哭哭兔');
      const gulu = await findVariant(crybaby?.id, '咕噜咕噜');
      const lianxia = await findVariant(crybaby?.id, '恋夏一族');
      const chipDale = await findVariant(disney?.id, '奇奇和蒂蒂');
      const donald = await findVariant(disney?.id, '唐老鸭的歌唱');

      const upsertMapping = async (input: {
        object?: { id: number; name: string };
        variant?: { id: number; name: string };
        fallbackObjectName: string;
        fallbackVariantName: string;
        spuId: string;
        query: string;
        note: string;
      }) => {
        const ready = Boolean(input.object && input.variant);
        const status = ready ? 'enabled' : 'unmapped';
        const note = ready
          ? input.note
          : `初始化时未找到泡泡玛特/${input.fallbackObjectName}/${input.fallbackVariantName}主数据，请在数据源映射页面确认`;
        const externalMeta = JSON.stringify({
          query: input.query,
          spu_id: input.spuId
        });
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'qiandao_popmart',
            '千岛泡泡玛特',
            input.spuId,
            input.fallbackVariantName,
            externalMeta,
            category.id,
            input.object?.id || null,
            input.variant?.id || 0,
            category.name,
            input.object?.name || input.fallbackObjectName,
            input.variant?.name || input.fallbackVariantName,
            status,
            note
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE ? END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            '千岛泡泡玛特',
            input.fallbackVariantName,
            externalMeta,
            category.id,
            input.object?.id || null,
            input.variant?.id || 0,
            category.name,
            input.object?.name || input.fallbackObjectName,
            input.variant?.name || input.fallbackVariantName,
            status,
            note,
            'qiandao_popmart',
            input.spuId
          ]
        );
      };

      await upsertMapping({
        object: crybaby,
        variant: cryingBunny,
        fallbackObjectName: '哭娃',
        fallbackVariantName: '哭哭兔',
        spuId: '791072292330313271',
        query: '眼泪工厂 哭哭兔',
        note: '千岛眼泪工厂系列-搪胶脸毛绒盲盒；不要误接同名40元手办款。主数据对象已改名为哭娃。'
      });
      await upsertMapping({
        object: crybaby,
        variant: gulu,
        fallbackObjectName: '哭娃',
        fallbackVariantName: '咕噜咕噜',
        spuId: '923539750290195305',
        query: '咕噜咕噜',
        note: '千岛 Vacation Mode On系列搪胶毛绒挂件 / Crybaby哭娃；不要误接挂绳、冰箱贴、周边挂件。'
      });
      await upsertMapping({
        object: crybaby,
        variant: lianxia,
        fallbackObjectName: '哭娃',
        fallbackVariantName: '恋夏一族',
        spuId: '923539678349500863',
        query: '恋夏一族',
        note: '千岛 Vacation Mode On系列搪胶毛绒挂件 / Crybaby哭娃；不要误接挂绳、冰箱贴、周边挂件。'
      });
      await upsertMapping({
        object: disney,
        variant: chipDale,
        fallbackObjectName: '迪士尼联名',
        fallbackVariantName: '奇奇和蒂蒂',
        spuId: '839239377744850095',
        query: '奇奇和蒂蒂',
        note: '千岛迪士尼联名系列搪胶毛绒挂件 / DIMOO；不要误接同名手办款和周边。'
      });
      await upsertMapping({
        object: disney,
        variant: donald,
        fallbackObjectName: '迪士尼联名',
        fallbackVariantName: '唐老鸭的歌唱',
        spuId: '839239297214219448',
        query: '唐老鸭的歌唱',
        note: '千岛迪士尼联名系列搪胶毛绒挂件 / DIMOO；不要误接同名手办款和周边。'
      });
    }
  },
  {
    id: '20260926_003_regroup_mokoko_series',
    name: 'Regroup MOKOKO SKUs under object MOKOKO系列 as variants',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const seriesName = 'MOKOKO系列';
      const items = [
        { oldObjectName: '大春花', variantName: '大春花', spuId: '704852597684613737', query: 'MOKOKO 春花', externalName: 'MOKOKO 春花' },
        { oldObjectName: '大甜心', variantName: '大甜心', spuId: '675597453717760702', query: '大甜心', externalName: '大甜心' },
        { oldObjectName: '小甜心', variantName: '小甜心', spuId: '672953785382971923', query: '小甜心', externalName: '小甜心' },
        { oldObjectName: '毛球', variantName: '毛球', spuId: '915985249635145047', query: '毛球', externalName: '毛球' },
        { oldObjectName: '白裙子', variantName: '白裙子', spuId: '704906800172085180', query: 'FALL INTO SPRING', externalName: 'FALL INTO SPRING' },
        { oldObjectName: '闪闪', variantName: '闪闪', spuId: '801090280999627960', query: '闪闪', externalName: '闪闪' },
        { oldObjectName: '醒醒', variantName: '醒醒', spuId: '970617028555622512', query: '醒醒', externalName: '醒醒' },
        { oldObjectName: '晒晒', variantName: '晒晒', spuId: '897177903526088129', query: '晒晒', externalName: '晒晒' },
        { oldObjectName: '万圣节', variantName: '万圣节', spuId: '789523968431240995', query: 'Magic of Pumpkin', externalName: 'Magic of Pumpkin' }
      ];

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );

      await dbRun(
        db,
        'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [category.id, seriesName]
      );
      const series = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, seriesName]
      );
      if (!series) throw new Error('Failed to ensure object MOKOKO系列');
      await dbRun(
        db,
        'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [series.id]
      );

      const tableHasColumn = async (tableName: string, columnName: string) => {
        if (!(await migrationTableExists(db, tableName))) return false;
        const columns = await dbAll<{ name: string }>(
          db,
          `PRAGMA table_info(${quoteMigrationIdentifier(tableName)})`
        );
        return columns.some((column) => column.name === columnName);
      };

      const retargetNamedRows = async (
        tableName: string,
        objectColumn: string,
        variantColumn: string | null,
        oldObjectName: string,
        variantName: string,
        categoryColumn?: string
      ) => {
        if (!(await tableHasColumn(tableName, objectColumn))) return;
        const quotedTable = quoteMigrationIdentifier(tableName);
        const quotedObject = quoteMigrationIdentifier(objectColumn);
        const hasUpdatedAt = await tableHasColumn(tableName, 'updated_at');
        const setUpdatedAt = hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';
        const categoryFilter = categoryColumn && (await tableHasColumn(tableName, categoryColumn))
          ? ` AND ${quoteMigrationIdentifier(categoryColumn)} = ?`
          : '';
        const categoryParams = categoryFilter ? [categoryName] : [];

        if (variantColumn && (await tableHasColumn(tableName, variantColumn))) {
          const quotedVariant = quoteMigrationIdentifier(variantColumn);
          await dbRun(
            db,
            `UPDATE ${quotedTable}
             SET ${quotedObject} = ?, ${quotedVariant} = ?${setUpdatedAt}
             WHERE ${quotedObject} = ?
               AND COALESCE(${quotedVariant}, '') IN ('', ?)
               ${categoryFilter}`,
            [seriesName, variantName, oldObjectName, variantName, ...categoryParams]
          );
          return;
        }

        await dbRun(
          db,
          `UPDATE ${quotedTable}
           SET ${quotedObject} = ?${setUpdatedAt}
           WHERE ${quotedObject} = ?${categoryFilter}`,
          [seriesName, oldObjectName, ...categoryParams]
        );
      };

      const retargetByObjectId = async (
        tableName: string,
        oldObjectId: number,
        variantId: number,
        variantName: string
      ) => {
        if (!(await tableHasColumn(tableName, 'object_id'))) return;
        const quotedTable = quoteMigrationIdentifier(tableName);
        const hasUpdatedAt = await tableHasColumn(tableName, 'updated_at');
        const setUpdatedAt = hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';
        const sets = ['object_id = ?'];
        const params: Array<number | string> = [series.id];
        if (await tableHasColumn(tableName, 'variant_id')) {
          sets.push('variant_id = ?');
          params.push(variantId);
        }
        if (await tableHasColumn(tableName, 'object_name')) {
          sets.push('object_name = ?');
          params.push(seriesName);
        }
        if (await tableHasColumn(tableName, 'variant_name')) {
          sets.push('variant_name = ?');
          params.push(variantName);
        }
        if (await tableHasColumn(tableName, 'category_id')) {
          sets.push('category_id = ?');
          params.push(category.id);
        }
        params.push(oldObjectId);
        await dbRun(
          db,
          `UPDATE ${quotedTable}
           SET ${sets.join(', ')}${setUpdatedAt}
           WHERE object_id = ?`,
          params
        );
      };

      for (const item of items) {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [series.id, item.variantName]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [series.id, item.variantName]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.variantName}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );

        const oldObject = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, item.oldObjectName]
        );

        if (oldObject && oldObject.id !== series.id) {
          const oldVariants = await dbAll<{ id: number; name: string }>(
            db,
            'SELECT id, name FROM variants WHERE object_id = ? AND COALESCE(is_archived, 0) = 0',
            [oldObject.id]
          );
          for (const oldVariant of oldVariants) {
            if (oldVariant.name === item.variantName) {
              await dbRun(
                db,
                `UPDATE variants
                 SET is_archived = 1,
                     archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [oldVariant.id]
              );
              continue;
            }
            const clash = await dbGet<{ id: number }>(
              db,
              'SELECT id FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0',
              [series.id, oldVariant.name]
            );
            if (clash) {
              await dbRun(
                db,
                `UPDATE variants
                 SET is_archived = 1,
                     archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [oldVariant.id]
              );
              continue;
            }
            await dbRun(
              db,
              'UPDATE variants SET object_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [series.id, oldVariant.id]
            );
          }

          await retargetByObjectId('source_mappings', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('original_price_records', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('product_archives', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('follows', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('watchlist_items', oldObject.id, variant.id, item.variantName);

          await dbRun(
            db,
            `UPDATE objects
             SET is_archived = 1,
                 archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [oldObject.id]
          );
        }

        await retargetNamedRows('price_records', 'object_name', 'variant', item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('buying_plans', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('selling_plans', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('positions', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('ended_positions', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('sell_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('follows', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('original_price_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('annual_plan_items', 'object_name', null, item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('abnormal_monitor_reads', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('risk_reviews', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('risk_check_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('speculation_cycle_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('category_profiles', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('product_archives', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('market_book_snapshots', 'object_name', 'variant', item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('market_trades', 'object_name', 'variant', item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('source_mappings', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');

        if (await migrationTableExists(db, 'source_mappings')) {
          const externalMeta = JSON.stringify({ query: item.query, spu_id: item.spuId });
          await dbRun(
            db,
            `INSERT OR IGNORE INTO source_mappings
               (source_key, source_name, external_key, external_name, external_meta_json,
                category_id, object_id, variant_id, category_name, object_name, variant_name,
                status, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              'qiandao_popmart',
              '千岛泡泡玛特',
              item.spuId,
              item.externalName,
              externalMeta,
              category.id,
              series.id,
              variant.id,
              category.name,
              series.name,
              variant.name,
              'enabled',
              '已归入 MOKOKO系列 变体；按单款 SPU 抓价，不把大小甜心合成一条。'
            ]
          );
          await dbRun(
            db,
            `UPDATE source_mappings
             SET source_name = ?,
                 external_name = ?,
                 external_meta_json = ?,
                 category_id = ?,
                 object_id = ?,
                 variant_id = ?,
                 category_name = ?,
                 object_name = ?,
                 variant_name = ?,
                 status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
                 note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE source_key = ? AND external_key = ?`,
            [
              '千岛泡泡玛特',
              item.externalName,
              externalMeta,
              category.id,
              series.id,
              variant.id,
              category.name,
              series.name,
              variant.name,
              '已归入 MOKOKO系列 变体；按单款 SPU 抓价，不把大小甜心合成一条。',
              'qiandao_popmart',
              item.spuId
            ]
          );
        }
      }
    }
  },
  {
    id: '20260926_004_regroup_zsiga_series',
    name: 'Regroup Zsiga SKUs, rename 嘎子姐 to 向往之处, and enable 遇见的惊喜 scrape',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const seriesName = 'Zsiga';
      const items = [
        {
          oldObjectNames: ['嘎子姐', '向往之处'],
          variantName: '向往之处',
          spuId: '875239228831738922',
          query: '向往之处',
          externalName: '向往之处',
          note: '千岛 Zsiga 向往之处1/8可动人偶；对象由嘎子姐改名并归入 Zsiga。'
        },
        {
          oldObjectNames: ['姜饼人'],
          variantName: '姜饼人',
          spuId: '927988138113005044',
          query: '姜饼人1/8',
          externalName: '姜饼人1/8',
          note: '千岛 Zsiga 姜饼人1/8可动人偶。'
        },
        {
          oldObjectNames: ['遇见的惊喜'],
          variantName: '遇见的惊喜',
          spuId: '1046003922327624571',
          query: '遇见的惊喜1/8',
          externalName: '遇见的惊喜1/8可动人偶',
          note: '新品正式采集：千岛 Zsiga 遇见的惊喜1/8可动人偶。不要误接人生秀场系列迷你包、冰箱贴、胸针、斜挎包。'
        }
      ];

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );
      await dbRun(
        db,
        'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [category.id, seriesName]
      );
      const series = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, seriesName]
      );
      if (!series) throw new Error('Failed to ensure object Zsiga');
      await dbRun(
        db,
        'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [series.id]
      );

      const tableHasColumn = async (tableName: string, columnName: string) => {
        if (!(await migrationTableExists(db, tableName))) return false;
        const columns = await dbAll<{ name: string }>(
          db,
          `PRAGMA table_info(${quoteMigrationIdentifier(tableName)})`
        );
        return columns.some((column) => column.name === columnName);
      };

      const retargetNamedRows = async (
        tableName: string,
        objectColumn: string,
        variantColumn: string | null,
        oldObjectName: string,
        variantName: string,
        categoryColumn?: string
      ) => {
        if (!(await tableHasColumn(tableName, objectColumn))) return;
        const quotedTable = quoteMigrationIdentifier(tableName);
        const quotedObject = quoteMigrationIdentifier(objectColumn);
        const hasUpdatedAt = await tableHasColumn(tableName, 'updated_at');
        const setUpdatedAt = hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';
        const categoryFilter = categoryColumn && (await tableHasColumn(tableName, categoryColumn))
          ? ` AND ${quoteMigrationIdentifier(categoryColumn)} = ?`
          : '';
        const categoryParams = categoryFilter ? [categoryName] : [];

        if (variantColumn && (await tableHasColumn(tableName, variantColumn))) {
          const quotedVariant = quoteMigrationIdentifier(variantColumn);
          await dbRun(
            db,
            `UPDATE ${quotedTable}
             SET ${quotedObject} = ?, ${quotedVariant} = ?${setUpdatedAt}
             WHERE ${quotedObject} = ?
               AND COALESCE(${quotedVariant}, '') IN ('', ?)
               ${categoryFilter}`,
            [seriesName, variantName, oldObjectName, variantName, ...categoryParams]
          );
          return;
        }

        await dbRun(
          db,
          `UPDATE ${quotedTable}
           SET ${quotedObject} = ?${setUpdatedAt}
           WHERE ${quotedObject} = ?${categoryFilter}`,
          [seriesName, oldObjectName, ...categoryParams]
        );
      };

      const retargetByObjectId = async (
        tableName: string,
        oldObjectId: number,
        variantId: number,
        variantName: string
      ) => {
        if (!(await tableHasColumn(tableName, 'object_id'))) return;
        const quotedTable = quoteMigrationIdentifier(tableName);
        const hasUpdatedAt = await tableHasColumn(tableName, 'updated_at');
        const setUpdatedAt = hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';
        const sets = ['object_id = ?'];
        const params: Array<number | string> = [series.id];
        if (await tableHasColumn(tableName, 'variant_id')) {
          sets.push('variant_id = ?');
          params.push(variantId);
        }
        if (await tableHasColumn(tableName, 'object_name')) {
          sets.push('object_name = ?');
          params.push(seriesName);
        }
        if (await tableHasColumn(tableName, 'variant_name')) {
          sets.push('variant_name = ?');
          params.push(variantName);
        }
        if (await tableHasColumn(tableName, 'category_id')) {
          sets.push('category_id = ?');
          params.push(category.id);
        }
        params.push(oldObjectId);
        await dbRun(
          db,
          `UPDATE ${quotedTable}
           SET ${sets.join(', ')}${setUpdatedAt}
           WHERE object_id = ?`,
          params
        );
      };

      const namedTables: Array<{
        table: string;
        objectColumn: string;
        variantColumn: string | null;
        categoryColumn?: string;
      }> = [
        { table: 'price_records', objectColumn: 'object_name', variantColumn: 'variant', categoryColumn: 'category' },
        { table: 'buying_plans', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'selling_plans', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'positions', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'ended_positions', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'sell_records', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'follows', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'original_price_records', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'annual_plan_items', objectColumn: 'object_name', variantColumn: null, categoryColumn: 'category' },
        { table: 'abnormal_monitor_reads', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'risk_reviews', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'risk_check_records', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'speculation_cycle_records', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'category_profiles', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'product_archives', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' },
        { table: 'market_book_snapshots', objectColumn: 'object_name', variantColumn: 'variant', categoryColumn: 'category' },
        { table: 'market_trades', objectColumn: 'object_name', variantColumn: 'variant', categoryColumn: 'category' },
        { table: 'source_mappings', objectColumn: 'object_name', variantColumn: 'variant_name', categoryColumn: 'category_name' }
      ];

      for (const item of items) {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [series.id, item.variantName]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [series.id, item.variantName]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.variantName}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );

        for (const oldObjectName of item.oldObjectNames) {
          const oldObject = await dbGet<{ id: number; name: string }>(
            db,
            'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
            [category.id, oldObjectName]
          );
          if (oldObject && oldObject.id !== series.id) {
            const oldVariants = await dbAll<{ id: number; name: string }>(
              db,
              'SELECT id, name FROM variants WHERE object_id = ? AND COALESCE(is_archived, 0) = 0',
              [oldObject.id]
            );
            for (const oldVariant of oldVariants) {
              if (oldVariant.name === item.variantName) {
                await dbRun(
                  db,
                  `UPDATE variants
                   SET is_archived = 1,
                       archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                       updated_at = CURRENT_TIMESTAMP
                   WHERE id = ?`,
                  [oldVariant.id]
                );
                continue;
              }
              const clash = await dbGet<{ id: number }>(
                db,
                'SELECT id FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0',
                [series.id, oldVariant.name]
              );
              if (clash) {
                await dbRun(
                  db,
                  `UPDATE variants
                   SET is_archived = 1,
                       archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                       updated_at = CURRENT_TIMESTAMP
                   WHERE id = ?`,
                  [oldVariant.id]
                );
                continue;
              }
              await dbRun(
                db,
                'UPDATE variants SET object_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [series.id, oldVariant.id]
              );
            }

            await retargetByObjectId('source_mappings', oldObject.id, variant.id, item.variantName);
            await retargetByObjectId('original_price_records', oldObject.id, variant.id, item.variantName);
            await retargetByObjectId('product_archives', oldObject.id, variant.id, item.variantName);
            await retargetByObjectId('follows', oldObject.id, variant.id, item.variantName);
            await retargetByObjectId('watchlist_items', oldObject.id, variant.id, item.variantName);

            await dbRun(
              db,
              `UPDATE objects
               SET is_archived = 1,
                   archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [oldObject.id]
            );
          }

          for (const named of namedTables) {
            await retargetNamedRows(
              named.table,
              named.objectColumn,
              named.variantColumn,
              oldObjectName,
              item.variantName,
              named.categoryColumn
            );
          }
        }

        if (item.variantName === '向往之处' && (await tableHasColumn('product_archives', 'archive_name'))) {
          await dbRun(
            db,
            `UPDATE product_archives
             SET archive_name = CASE
                   WHEN archive_name = '嘎子姐' OR archive_name = '向往之处' THEN 'Zsiga / 向往之处'
                   ELSE REPLACE(REPLACE(archive_name, '嘎子姐 /', 'Zsiga /'), '向往之处 /', 'Zsiga /')
                 END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE category_name = ?
               AND object_name = ?
               AND COALESCE(variant_name, '') = ?
               AND COALESCE(is_deleted, 0) = 0`,
            [categoryName, seriesName, item.variantName]
          );
        }

        if (await migrationTableExists(db, 'source_mappings')) {
          const externalMeta = JSON.stringify({ query: item.query, spu_id: item.spuId });
          await dbRun(
            db,
            `INSERT OR IGNORE INTO source_mappings
               (source_key, source_name, external_key, external_name, external_meta_json,
                category_id, object_id, variant_id, category_name, object_name, variant_name,
                status, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              'qiandao_popmart',
              '千岛泡泡玛特',
              item.spuId,
              item.externalName,
              externalMeta,
              category.id,
              series.id,
              variant.id,
              category.name,
              series.name,
              variant.name,
              'enabled',
              item.note
            ]
          );
          await dbRun(
            db,
            `UPDATE source_mappings
             SET source_name = ?,
                 external_name = ?,
                 external_meta_json = ?,
                 category_id = ?,
                 object_id = ?,
                 variant_id = ?,
                 category_name = ?,
                 object_name = ?,
                 variant_name = ?,
                 status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
                 note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE source_key = ? AND external_key = ?`,
            [
              '千岛泡泡玛特',
              item.externalName,
              externalMeta,
              category.id,
              series.id,
              variant.id,
              category.name,
              series.name,
              variant.name,
              item.note,
              'qiandao_popmart',
              item.spuId
            ]
          );
        }
      }
    }
  },
  {
    id: '20260926_005_regroup_lucky_bag_exclusive',
    name: 'Regroup lucky-bag exclusive SKUs under object 福袋专属',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const seriesName = '福袋专属';
      const items = [
        { oldObjectName: '飞行员', variantName: '飞行员', spuId: '593651152747287737', query: 'JUMP FOR JOY', externalName: 'JUMP FOR JOY' },
        { oldObjectName: '大米兰', variantName: '大米兰', spuId: '778075948925892646', query: '大米兰', externalName: '大米兰' },
        { oldObjectName: '拿铁', variantName: '拿铁', spuId: '650794262396462371', query: '拿铁', externalName: '拿铁' },
        { oldObjectName: '情人节', variantName: '情人节', spuId: '681855448701274650', query: 'Catch Me If You Like Me', externalName: 'Catch Me If You Like Me' },
        { oldObjectName: '蓝裙子', variantName: '蓝裙子', spuId: '740254741795247881', query: 'The Blue Diamond', externalName: 'The Blue Diamond' }
      ];

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );
      await dbRun(
        db,
        'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [category.id, seriesName]
      );
      const series = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, seriesName]
      );
      if (!series) throw new Error('Failed to ensure object 福袋专属');
      await dbRun(
        db,
        'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [series.id]
      );

      const tableHasColumn = async (tableName: string, columnName: string) => {
        if (!(await migrationTableExists(db, tableName))) return false;
        const columns = await dbAll<{ name: string }>(
          db,
          `PRAGMA table_info(${quoteMigrationIdentifier(tableName)})`
        );
        return columns.some((column) => column.name === columnName);
      };

      const retargetNamedRows = async (
        tableName: string,
        objectColumn: string,
        variantColumn: string | null,
        oldObjectName: string,
        variantName: string,
        categoryColumn?: string
      ) => {
        if (!(await tableHasColumn(tableName, objectColumn))) return;
        const quotedTable = quoteMigrationIdentifier(tableName);
        const quotedObject = quoteMigrationIdentifier(objectColumn);
        const hasUpdatedAt = await tableHasColumn(tableName, 'updated_at');
        const setUpdatedAt = hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';
        const categoryFilter = categoryColumn && (await tableHasColumn(tableName, categoryColumn))
          ? ` AND ${quoteMigrationIdentifier(categoryColumn)} = ?`
          : '';
        const categoryParams = categoryFilter ? [categoryName] : [];

        if (variantColumn && (await tableHasColumn(tableName, variantColumn))) {
          const quotedVariant = quoteMigrationIdentifier(variantColumn);
          await dbRun(
            db,
            `UPDATE ${quotedTable}
             SET ${quotedObject} = ?, ${quotedVariant} = ?${setUpdatedAt}
             WHERE ${quotedObject} = ?
               AND COALESCE(${quotedVariant}, '') IN ('', ?)
               ${categoryFilter}`,
            [seriesName, variantName, oldObjectName, variantName, ...categoryParams]
          );
          return;
        }

        await dbRun(
          db,
          `UPDATE ${quotedTable}
           SET ${quotedObject} = ?${setUpdatedAt}
           WHERE ${quotedObject} = ?${categoryFilter}`,
          [seriesName, oldObjectName, ...categoryParams]
        );
      };

      const retargetByObjectId = async (
        tableName: string,
        oldObjectId: number,
        variantId: number,
        variantName: string
      ) => {
        if (!(await tableHasColumn(tableName, 'object_id'))) return;
        const quotedTable = quoteMigrationIdentifier(tableName);
        const hasUpdatedAt = await tableHasColumn(tableName, 'updated_at');
        const setUpdatedAt = hasUpdatedAt ? ', updated_at = CURRENT_TIMESTAMP' : '';
        const sets = ['object_id = ?'];
        const params: Array<number | string> = [series.id];
        if (await tableHasColumn(tableName, 'variant_id')) {
          sets.push('variant_id = ?');
          params.push(variantId);
        }
        if (await tableHasColumn(tableName, 'object_name')) {
          sets.push('object_name = ?');
          params.push(seriesName);
        }
        if (await tableHasColumn(tableName, 'variant_name')) {
          sets.push('variant_name = ?');
          params.push(variantName);
        }
        if (await tableHasColumn(tableName, 'category_id')) {
          sets.push('category_id = ?');
          params.push(category.id);
        }
        params.push(oldObjectId);
        await dbRun(
          db,
          `UPDATE ${quotedTable}
           SET ${sets.join(', ')}${setUpdatedAt}
           WHERE object_id = ?`,
          params
        );
      };

      for (const item of items) {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [series.id, item.variantName]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [series.id, item.variantName]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.variantName}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );

        const oldObject = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, item.oldObjectName]
        );

        if (oldObject && oldObject.id !== series.id) {
          const oldVariants = await dbAll<{ id: number; name: string }>(
            db,
            'SELECT id, name FROM variants WHERE object_id = ? AND COALESCE(is_archived, 0) = 0',
            [oldObject.id]
          );
          for (const oldVariant of oldVariants) {
            if (oldVariant.name === item.variantName) {
              await dbRun(
                db,
                `UPDATE variants
                 SET is_archived = 1,
                     archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [oldVariant.id]
              );
              continue;
            }
            const clash = await dbGet<{ id: number }>(
              db,
              'SELECT id FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0',
              [series.id, oldVariant.name]
            );
            if (clash) {
              await dbRun(
                db,
                `UPDATE variants
                 SET is_archived = 1,
                     archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [oldVariant.id]
              );
              continue;
            }
            await dbRun(
              db,
              'UPDATE variants SET object_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [series.id, oldVariant.id]
            );
          }

          await retargetByObjectId('source_mappings', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('original_price_records', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('product_archives', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('follows', oldObject.id, variant.id, item.variantName);
          await retargetByObjectId('watchlist_items', oldObject.id, variant.id, item.variantName);

          await dbRun(
            db,
            `UPDATE objects
             SET is_archived = 1,
                 archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [oldObject.id]
          );
        }

        await retargetNamedRows('price_records', 'object_name', 'variant', item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('buying_plans', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('selling_plans', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('positions', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('ended_positions', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('sell_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('follows', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('original_price_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('annual_plan_items', 'object_name', null, item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('abnormal_monitor_reads', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('risk_reviews', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('risk_check_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('speculation_cycle_records', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('category_profiles', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('product_archives', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');
        await retargetNamedRows('market_book_snapshots', 'object_name', 'variant', item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('market_trades', 'object_name', 'variant', item.oldObjectName, item.variantName, 'category');
        await retargetNamedRows('source_mappings', 'object_name', 'variant_name', item.oldObjectName, item.variantName, 'category_name');

        if (await migrationTableExists(db, 'source_mappings')) {
          const externalMeta = JSON.stringify({ query: item.query, spu_id: item.spuId });
          const note = '已归入福袋专属变体；按单款 SPU 抓价。';
          await dbRun(
            db,
            `INSERT OR IGNORE INTO source_mappings
               (source_key, source_name, external_key, external_name, external_meta_json,
                category_id, object_id, variant_id, category_name, object_name, variant_name,
                status, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              'qiandao_popmart',
              '千岛泡泡玛特',
              item.spuId,
              item.externalName,
              externalMeta,
              category.id,
              series.id,
              variant.id,
              category.name,
              series.name,
              variant.name,
              'enabled',
              note
            ]
          );
          await dbRun(
            db,
            `UPDATE source_mappings
             SET source_name = ?,
                 external_name = ?,
                 external_meta_json = ?,
                 category_id = ?,
                 object_id = ?,
                 variant_id = ?,
                 category_name = ?,
                 object_name = ?,
                 variant_name = ?,
                 status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
                 note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE source_key = ? AND external_key = ?`,
            [
              '千岛泡泡玛特',
              item.externalName,
              externalMeta,
              category.id,
              series.id,
              variant.id,
              category.name,
              series.name,
              variant.name,
              note,
              'qiandao_popmart',
              item.spuId
            ]
          );
        }
      }
    }
  },
  {
    id: '20260926_006_seed_zsiga_gen3_surprise_portrait',
    name: 'Freeze Zsiga gen3 遇见的惊喜 watch portrait without inventing prices or outcomes',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const freezeDate = '2026-09-26';
      const freezeMarker = `认知冻结日：${freezeDate}`;
      const categoryName = '泡泡玛特';
      const seriesName = 'Zsiga';
      const variantName = '遇见的惊喜';

      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      const series = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, seriesName]
      );
      if (!series) return;
      const variant = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM variants WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0',
        [series.id, variantName]
      );
      if (!variant) return;

      if (await migrationTableExists(db, 'category_profiles')) {
        const existingVariantProfile = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ?
             AND COALESCE(variant_name, '') = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [categoryName, seriesName, variantName]
        );
        if (!existingVariantProfile) {
          await dbRun(
            db,
            `INSERT INTO category_profiles
              (category_id, category_name, object_name, variant_name, business_style, operation_scene,
               supply_mode, sales_mode, price_pattern, risk_points, operating_discipline, data_caliber,
               experience_notes, decision_notes, extra_json, status, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              seriesName,
              variantName,
              'mixed',
              'offline_first',
              'Zsiga 嘎子姐第三代。用户口述前两天发布，约2026-09-24前后，精确发售日待核。截止2026-09-26，线下部分门店还在补。这不是通货补，也还没写成线上线下随处可买。持续跟踪补货范围会不会扩大，不把当前部分门店有货写成已经补死或已经停补。',
              '新品窗口有热度，也有一定溢价。热度和溢价只说明当下有人追，不证明能囤。一代向往之处已经走过阶段性大补和停补后的承接；三代刚发，不能把一代底仓逻辑套过来。',
              '刚发就有溢价。没有口述原价和回收价，不补造数字。价格高本身也是风险：溢价里已经含了新品热度和更好看的预期。后续若线下补货扩大或滑成通货补，这段溢价会先被供给打。不把千岛当天价写成原价或底部。',
              '最大风险是把三代新品溢价当成布局位。当前还在补，只是范围还停在部分线下门店。若补货从部分门店扩到线上随时能买，供给结构会变。更好看是主观设计判断，不是硬度，也不能替代群里是否长期收。',
              '当前只盯、不加仓。先看线下补货停不停、会不会扩大、溢价还在不在。价格高时不动，和哭娃、迪士尼同一条纪律。一代向往之处的A仓不自动授权三代。补货变化写在价格备注里。',
              '发布按“前两天”记到约2026-09-24，精确发售日待核。热度、一定溢价、线下部分门店还在补、主观比一代好看一点，均为2026-09-26用户口述。未报原价和回收价，不写进原价表，也不向日线补写虚构价格。千岛只采1/8可动人偶，不接迷你包/冰箱贴/胸针/斜挎包。',
              `${freezeMarker}。遇见的惊喜是嘎子姐第三代，一代是向往之处。二代是哪款这次没点名，不把姜饼人自动写成二代。一代经验只用来提醒供给节奏，不把一代价格、A仓和停补后的承接套到三代刚发的溢价上。`,
              '决策时先问：还在不在补、补的范围有没有扩大、溢价还在不在、有没有变成通货补。有热度可以盯，不能买。更好看只作设计备注。',
              JSON.stringify({
                series: 'zsiga_gen3',
                generation: 3,
                gen1: '向往之处',
                cognition_frozen_at: freezeDate,
                released_about: '2026-09-24',
                released_caliber: 'user_said_two_days_ago',
                premium: 'some_unspecified',
                heat: true,
                looks_better_than_gen1: 'subjective',
                replenishment: {
                  as_of: freezeDate,
                  channels: ['some_offline_stores'],
                  status: 'partial_offline_restock_not_currency_supply'
                }
              }),
              `${freezeMarker}。用户口述整理；持续跟踪补货，不改写后续结局。`
            ]
          );
        }

        const existingSeriesProfile = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ?
             AND COALESCE(variant_name, '') = ''
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [categoryName, seriesName]
        );
        if (!existingSeriesProfile) {
          await dbRun(
            db,
            `INSERT INTO category_profiles
              (category_id, category_name, object_name, variant_name, business_style, operation_scene,
               supply_mode, sales_mode, price_pattern, risk_points, operating_discipline, data_caliber,
               experience_notes, decision_notes, extra_json, status, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              seriesName,
              '',
              'mixed',
              'online_offline',
              'Zsiga 1/8可动人偶线。一代向往之处已经历阶段性大补，不是通货补，现在做底仓分层占位。三代遇见的惊喜刚发，线下部分门店还在补。各代供给分开看，不把一代停补后的稀缺写成三代刚发也稀缺。',
              '一代有真实消耗和长期承接，已经验证过。三代当前有热度、有一定溢价、主观比一代好看一点，仍只是新品窗口，不是同一套仓位逻辑。',
              '一代看停补后的供给压力锚；三代看首发溢价还在不在、线下补货扩不扩大。两套价格不能混用。',
              '换代更好看和有热度，都不能授权加仓。三代若被养成下一个通货主力，溢价会被供给打穿。',
              '一代继续按已有A仓纪律；三代只盯。不把泡泡玛特升回主做。',
              `${freezeMarker}。系列画像只固定代际关系：向往之处=一代，遇见的惊喜=三代。二代未点名。`,
              `${freezeMarker}。系列拆代看供给，不把一代A仓复制到三代。`,
              '先认代，再认供给。三代没走完补货观察前，不加仓。',
              JSON.stringify({
                series: 'zsiga',
                cognition_frozen_at: freezeDate,
                gen1: '向往之处',
                gen3: '遇见的惊喜'
              }),
              `${freezeMarker}。对象级画像；单款另有变体画像。`
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'product_archives')) {
        const archiveName = `${seriesName} / ${variantName}`;
        const existingArchive = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM product_archives
           WHERE archive_name = ? AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [archiveName]
        );
        let archiveId = existingArchive?.id;
        if (!archiveId) {
          await dbRun(
            db,
            `INSERT INTO product_archives
              (category_id, category_name, object_id, object_name, variant_id, variant_name,
               archive_name, position_level, one_sentence_judgment, raw_description,
               issue_info, theme_design, trading_process, risk_basis, experience_note,
               pending_questions, confidence, status, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              series.id,
              series.name,
              variant.id,
              variant.name,
              archiveName,
              'watch',
              '嘎子姐第三代，刚发有热度也有溢价，线下部分门店还在补，只盯不买。',
              'Zsiga 三代 1/8。用户口述前两天发布，有热度、有一定溢价，主观上比一代好看一点。原价和回收价未报。',
              '约2026-09-24前后发布，精确发售日待核。截止2026-09-26线下部分门店还在补。部分门店补货不等于通货补，也不等于已经停补。',
              '用户主观判断比一代向往之处好看一点。这是设计观感，不是硬度和承接证据。',
              '千岛只采1/8可动人偶。群里热度和溢价用来判断当下有没有人追，不用来开仓。',
              '新品溢价和更好看都会在补货扩大时先被打。一代向往之处能做A仓，是因为已经走过阶段性大补并且没有通货补；三代还在这个观察的起点。',
              `${freezeMarker}。有热度、有一定溢价、线下部分门店还在补、比一代好看一点。后续补货扩大、停补或破发都只追加带日期记录，不改写V0.1。`,
              '精确发售日、原价、回收价、线下补货会不会扩大、会不会上线放开卖、会不会变成通货补。补货变化写在价格备注里。',
              'rough',
              `${freezeMarker}。用户口述建档，后续只追加带日期变化，不改写V0.1。`
            ]
          );
          const created = await dbGet<{ id: number }>(
            db,
            'SELECT id FROM product_archives WHERE archive_name = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1',
            [archiveName]
          );
          archiveId = created?.id;
        }

        if (archiveId && (await migrationTableExists(db, 'product_archive_stages'))) {
          const stages = [
            {
              name: '首发窗口',
              time: '约2026-09-24前后至2026-09-26',
              type: '新品首发 / 溢价观察',
              summary: '前两天发布的嘎子姐第三代。有热度，有一定溢价，主观比一代好看一点。原价和精确发售日未留存，不补造。',
              actionRule: '新品溢价只观察，不把更好看和有热度写成买入许可。',
              evidence: '用户2026-09-26口述。无本地价格序列，不向日线补写。',
              sortOrder: 1
            },
            {
              name: '线下部分门店补货',
              time: '至2026-09-26',
              type: '阶段性补货 / 未补死',
              summary: '现在还在线下部分门店补。范围有限，不是线上线下长期随处可买的通货补。会不会扩大待看。',
              actionRule: '跟踪补货范围。部分门店有货时不动；一旦扩大或变通货补，按供给结构处理，不再用首发热度护航。',
              evidence: '用户当天口述当前供给。未写入日线。',
              sortOrder: 2
            }
          ];
          for (const stage of stages) {
            const existingStage = await dbGet<{ id: number }>(
              db,
              `SELECT id FROM product_archive_stages
               WHERE archive_id = ? AND stage_name = ? AND COALESCE(is_deleted, 0) = 0
               LIMIT 1`,
              [archiveId, stage.name]
            );
            if (existingStage) continue;
            await dbRun(
              db,
              `INSERT INTO product_archive_stages
                (archive_id, stage_name, time_text, stage_type, stage_summary, action_rule,
                 evidence_note, confidence, sort_order, note, is_deleted, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, 'rough', ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [
                archiveId,
                stage.name,
                stage.time,
                stage.type,
                stage.summary,
                stage.actionRule,
                stage.evidence,
                stage.sortOrder,
                '不向价格历史补写虚构日期或精确价格。'
              ]
            );
          }
        }
      }

      if (await migrationTableExists(db, 'product_archives')) {
        const gen1 = await dbGet<{ id: number; experience_note: string; pending_questions: string }>(
          db,
          `SELECT id, experience_note, pending_questions
           FROM product_archives
           WHERE category_name = ?
             AND object_name = ?
             AND COALESCE(variant_name, '') IN ('向往之处', '嘎子姐', '')
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE WHEN variant_name = '向往之处' THEN 0 ELSE 1 END, id
           LIMIT 1`,
          [categoryName, seriesName]
        );
        if (gen1) {
          await dbRun(
            db,
            `UPDATE product_archives
             SET experience_note = ?,
                 pending_questions = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                gen1.experience_note,
                '2026-09-26补充：嘎子姐第三代遇见的惊喜已发',
                '2026-09-26补充：嘎子姐第三代遇见的惊喜已发。前两天左右上的，有热度、有一定溢价，线下部分门店还在补，主观比一代好看一点。一代已有的底仓分层不自动复制到三代；三代只盯供给和溢价。'
              ),
              appendOnce(
                gen1.pending_questions,
                '三代遇见的惊喜补货范围',
                '三代遇见的惊喜待确认：线下部分门店补货会不会扩大、会不会上线放开卖、溢价能维持多久。不把这些问题写回一代底仓条件。'
              ),
              gen1.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'category_profiles')) {
        const parent = await dbGet<{ id: number; experience_notes: string; decision_notes: string }>(
          db,
          `SELECT id, experience_notes, decision_notes
           FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ''
             AND COALESCE(variant_name, '') = ''
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
           LIMIT 1`,
          [categoryName]
        );
        if (parent) {
          await dbRun(
            db,
            `UPDATE category_profiles
             SET experience_notes = ?,
                 decision_notes = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                parent.experience_notes,
                '2026-09-26补充Zsiga三代遇见的惊喜',
                '2026-09-26补充Zsiga三代遇见的惊喜：嘎子姐第三代，前两天左右发布，有热度、有一定溢价，线下部分门店还在补，主观比一代好看一点。只盯不买。原价回收价未报，不补造。'
              ),
              appendOnce(
                parent.decision_notes,
                'Zsiga三代先看线下补货范围',
                'Zsiga三代遇见的惊喜先看线下补货范围和溢价还在不在，不把一代向往之处的A仓套过去。'
              ),
              parent.id
            ]
          );
        }
      }
    }
  },
  {
    id: '20260927_001_add_mokoko_find_labubu',
    name: 'Add 寻找LABUBU系列 as a MOKOKO系列 variant with Qiandao 搪胶毛绒吊卡 scrape',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const seriesName = 'MOKOKO系列';
      const variantName = '寻找LABUBU系列';
      const spuId = '1037744361988697639';
      const query = '寻找LABUBU系列MOKOKO搪胶毛绒吊卡';
      const externalName = '寻找LABUBU系列MOKOKO搪胶毛绒吊卡';
      const note = '新品采集：千岛 寻找LABUBU系列MOKOKO搪胶毛绒吊卡。不要误接陶瓷杯、爆米花桶、系列周边。';
      const leftoverObjectNames = ['寻找LABUBU', '寻找LABUBU系列'];

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );
      await dbRun(
        db,
        'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [category.id, seriesName]
      );
      const series = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, seriesName]
      );
      if (!series) throw new Error('Failed to ensure object MOKOKO系列');
      await dbRun(
        db,
        'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [series.id]
      );

      await dbRun(
        db,
        'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [series.id, variantName]
      );
      const variant = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
        [series.id, variantName]
      );
      if (!variant) throw new Error('Failed to ensure variant 寻找LABUBU系列');
      await dbRun(
        db,
        'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [variant.id]
      );

      for (const leftoverName of leftoverObjectNames) {
        const leftover = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, leftoverName]
        );
        if (!leftover || leftover.id === series.id) continue;

        await dbRun(
          db,
          `UPDATE variants
           SET is_archived = 1,
               archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
               updated_at = CURRENT_TIMESTAMP
           WHERE object_id = ? AND COALESCE(is_archived, 0) = 0`,
          [leftover.id]
        );
        if (await migrationTableExists(db, 'price_records')) {
          await dbRun(
            db,
            `UPDATE price_records
             SET object_name = ?, variant = ?, updated_at = CURRENT_TIMESTAMP
             WHERE category = ? AND object_name = ? AND COALESCE(variant, '') IN ('', ?)`,
            [seriesName, variantName, categoryName, leftoverName, variantName]
          );
        }
        if (await migrationTableExists(db, 'source_mappings')) {
          await dbRun(
            db,
            `UPDATE source_mappings
             SET object_id = ?,
                 variant_id = ?,
                 object_name = ?,
                 variant_name = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE object_id = ?`,
            [series.id, variant.id, seriesName, variantName, leftover.id]
          );
        }
        await dbRun(
          db,
          `UPDATE objects
           SET is_archived = 1,
               archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [leftover.id]
        );
      }

      if (await migrationTableExists(db, 'source_mappings')) {
        const externalMeta = JSON.stringify({ query, spu_id: spuId });
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'qiandao_popmart',
            '千岛泡泡玛特',
            spuId,
            externalName,
            externalMeta,
            category.id,
            series.id,
            variant.id,
            category.name,
            series.name,
            variant.name,
            'enabled',
            note
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            '千岛泡泡玛特',
            externalName,
            externalMeta,
            category.id,
            series.id,
            variant.id,
            category.name,
            series.name,
            variant.name,
            note,
            'qiandao_popmart',
            spuId
          ]
        );
      }
    }
  },
  {
    id: '20260927_002_seed_sony_camera_category',
    name: 'Seed Sony camera category with FE 600mm F6.3 GM, FX5 and RX10 V plus official price anchors and a daily quote todo',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '索尼相机';
      let category = await dbGet<{ id: number }>(
        db,
        "SELECT id FROM categories WHERE name = ?",
        [categoryName]
      );
      if (!category) {
        await dbRun(
          db,
          "INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          [categoryName]
        );
        category = await dbGet<{ id: number }>(
          db,
          "SELECT id FROM categories WHERE name = ?",
          [categoryName]
        );
      }
      if (!category) return;

      await dbRun(
        db,
        "UPDATE categories SET tracking_mode = 'active', is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [category.id]
      );

      const objectsWithVariants: Array<{ objectName: string; variants: string[] }> = [
        { objectName: '索尼 FE 600mm F6.3 GM OSS', variants: ['国行', '港版'] },
        { objectName: '索尼 FX5 单机', variants: ['国行'] },
        { objectName: '索尼 RX10 V', variants: ['国行', '港版'] }
      ];

      const objectIds: Record<string, number> = {};
      const variantIds: Record<string, { id: number; name: string }> = {};
      for (const item of objectsWithVariants) {
        await dbRun(
          db,
          "INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          [category.id, item.objectName]
        );
        const object = await dbGet<{ id: number }>(
          db,
          "SELECT id FROM objects WHERE category_id = ? AND name = ?",
          [category.id, item.objectName]
        );
        if (!object) throw new Error(`Failed to ensure object ${item.objectName}`);
        objectIds[item.objectName] = object.id;

        await dbRun(
          db,
          "UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          [object.id]
        );

        for (const variantName of item.variants) {
          await dbRun(
            db,
            "INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
            [object.id, variantName]
          );
          const variant = await dbGet<{ id: number; name: string }>(
            db,
            "SELECT id, name FROM variants WHERE object_id = ? AND name = ?",
            [object.id, variantName]
          );
          if (!variant) throw new Error(`Failed to ensure variant ${item.objectName} / ${variantName}`);
          variantIds[`${item.objectName} / ${variantName}`] = variant;

          await dbRun(
            db,
            "UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE object_id = ? AND name = ?",
            [object.id, variantName]
          );
        }
      }

      if (await migrationTableExists(db, 'original_price_records')) {
        const seedOriginalPrice = async (input: {
          objectName: string;
          variantName: string;
          price: number;
          effectiveDate: string;
          reason: string;
        }) => {
          const variant = variantIds[`${input.objectName} / ${input.variantName}`];
          if (!variant) throw new Error(`Missing variant for original price anchor: ${input.objectName} / ${input.variantName}`);
          const existing = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM original_price_records
             WHERE category_id = ?
               AND object_id = ?
               AND COALESCE(variant_id, 0) = ?
               AND original_price = ?
               AND effective_date = ?
               AND COALESCE(is_deleted, 0) = 0
             LIMIT 1`,
            [category.id, objectIds[input.objectName], variant.id, input.price, input.effectiveDate]
          );
          if (existing) return;
          await dbRun(
            db,
            `INSERT INTO original_price_records
              (category_id, category_name, object_id, object_name, variant_id, variant_name,
               original_price, effective_date, source, reason, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              objectIds[input.objectName],
              input.objectName,
              variant.id,
              variant.name,
              input.price,
              input.effectiveDate,
              '索尼中国官方建议零售价',
              input.reason,
              `索尼中国官方建议零售价：${input.objectName}（${input.variantName}）${input.price} 元，${input.effectiveDate} 发布。`
            ]
          );
        };

        await seedOriginalPrice({
          objectName: '索尼 FE 600mm F6.3 GM OSS',
          variantName: '国行',
          price: 24999,
          effectiveDate: '2026-09-15',
          reason: 'FE 600mm F6.3 GM OSS（SEL600F63GM）国行官方建议零售价，2026-09-15 发布'
        });
        await seedOriginalPrice({
          objectName: '索尼 FX5 单机',
          variantName: '国行',
          price: 32000,
          effectiveDate: '2026-07-22',
          reason: 'FX5 单机（ILME-FX5B）国行官方建议零售价，2026-07-22 发布'
        });
        await seedOriginalPrice({
          objectName: '索尼 RX10 V',
          variantName: '国行',
          price: 15199,
          effectiveDate: '2026-07-09',
          reason: 'RX10 V（DSC-RX10M5）国行官方建议零售价，2026-07-09 发布'
        });
      }

      if (await migrationTableExists(db, 'manual_todos')) {
        const todoTitle = '建立索尼相机档口日报价渠道';
        const existingTodo = await dbGet<{ id: number }>(
          db,
          "SELECT id FROM manual_todos WHERE title = ?",
          [todoTitle]
        );
        if (!existingTodo) {
          await dbRun(
            db,
            `INSERT INTO manual_todos
              (title, priority, status, due_date, note, domain, workspace, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              todoTitle,
              'high',
              'pending',
              null,
              '从相机回收档口/圈内朋友圈每日获取 FE 600 F6.3 / FX5 / RX10 V 国行港版回收报价，走 POST /api/price-records（type=manual）录入，品类：索尼相机。',
              'business',
              'business'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-seed-sony-camera-category-20260927', CURRENT_TIMESTAMP,
                   '主数据', 'create', '索尼相机', 'success', ?, ?,
                   '/master-data', 'business', 'business',
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              category: categoryName,
              trackingMode: 'active',
              objects: objectsWithVariants.map((item) => ({
                name: item.objectName,
                variants: item.variants
              })),
              officialPriceAnchors: [
                { object: '索尼 FE 600mm F6.3 GM OSS', variant: '国行', price: 24999, effectiveDate: '2026-09-15' },
                { object: '索尼 FX5 单机', variant: '国行', price: 32000, effectiveDate: '2026-07-22' },
                { object: '索尼 RX10 V', variant: '国行', price: 15199, effectiveDate: '2026-07-09' }
              ],
              source: '索尼中国官方建议零售价'
            }),
            String(category.id)
          ]
        );
      }
    }
  },
  {
    id: '20260928_001_seed_riftbound_category',
    name: 'Seed Riftbound trading card category with anniversary gift box, official price anchor and Qiandao quote todo',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '符文战场卡牌';
      let category = await dbGet<{ id: number }>(
        db,
        "SELECT id FROM categories WHERE name = ?",
        [categoryName]
      );
      if (!category) {
        await dbRun(
          db,
          "INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
          [categoryName]
        );
        category = await dbGet<{ id: number }>(
          db,
          "SELECT id FROM categories WHERE name = ?",
          [categoryName]
        );
      }
      if (!category) return;

      await dbRun(
        db,
        "UPDATE categories SET tracking_mode = 'active', is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [category.id]
      );

      const objectName = '一周年纪念套装礼盒';
      const variantName = '简中版';

      await dbRun(
        db,
        "INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
        [category.id, objectName]
      );
      const object = await dbGet<{ id: number }>(
        db,
        "SELECT id FROM objects WHERE category_id = ? AND name = ?",
        [category.id, objectName]
      );
      if (!object) throw new Error(`Failed to ensure object ${objectName}`);

      await dbRun(
        db,
        "UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [object.id]
      );

      await dbRun(
        db,
        "INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
        [object.id, variantName]
      );
      const variant = await dbGet<{ id: number; name: string }>(
        db,
        "SELECT id, name FROM variants WHERE object_id = ? AND name = ?",
        [object.id, variantName]
      );
      if (!variant) throw new Error(`Failed to ensure variant ${objectName} / ${variantName}`);

      await dbRun(
        db,
        "UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE object_id = ? AND name = ?",
        [object.id, variantName]
      );

      if (await migrationTableExists(db, 'original_price_records')) {
        const existing = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM original_price_records
           WHERE category_id = ?
             AND object_id = ?
             AND COALESCE(variant_id, 0) = ?
             AND original_price = ?
             AND effective_date = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [category.id, object.id, variant.id, 358, '2026-09-28']
        );
        if (!existing) {
          await dbRun(
            db,
            `INSERT INTO original_price_records
              (category_id, category_name, object_id, object_name, variant_id, variant_name,
               original_price, effective_date, source, reason, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              object.id,
              objectName,
              variant.id,
              variant.name,
              358,
              '2026-09-28',
              '拳头官方商城建议零售价',
              '《符文战场》（Riftbound）简中版一周年纪念套装礼盒官方定价，2026-09-28 正式发售',
              '拳头官方商城建议零售价：一周年纪念套装礼盒（简中版）358 元，2026-09-28 发售；每人限购 2 盒（供给上限靠限购）；含周年纪念卡 + 36 张闪卡符文卡 + 进阶补充包。'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'manual_todos')) {
        const todoTitle = '监控符文战场礼盒千岛盘口';
        const existingTodo = await dbGet<{ id: number }>(
          db,
          "SELECT id FROM manual_todos WHERE title = ?",
          [todoTitle]
        );
        if (!existingTodo) {
          await dbRun(
            db,
            `INSERT INTO manual_todos
              (title, priority, status, due_date, note, domain, workspace, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              todoTitle,
              'high',
              'pending',
              null,
              '上千岛查看一周年纪念套装礼盒求购价/闪购价（官方锚 358 元）；纪律：快进快出不留仓，官方加印公告 = 立即离场信号；后续 T1 主题礼盒等新发售按官宣补充 SKU。品类：符文战场卡牌。',
              'business',
              'business'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-seed-riftbound-category-20260928', CURRENT_TIMESTAMP,
                   '主数据', 'create', '符文战场卡牌', 'success', ?, ?,
                   '/master-data', 'business', 'business',
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              category: categoryName,
              trackingMode: 'active',
              objects: [{ name: objectName, variants: [variantName] }],
              officialPriceAnchors: [
                { object: objectName, variant: variantName, price: 358, effectiveDate: '2026-09-28' }
              ],
              source: '拳头官方商城建议零售价'
            }),
            String(category.id)
          ]
        );
      }
    }
  },
  {
    id: '20260930_001_seed_oppo_vivo_ota_activation_ban',
    name: 'Freeze OPPO/VIVO unactivated-phone pass-on ban after OTA activation chargebacks',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'category_profiles'))) return;

      const freezeDate = '2026-09-30';
      const freezeMarker = `认知冻结日：${freezeDate}`;
      const categoryNames = ['OPPO', 'VIVO'];

      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      const profileText = {
        supplyMode: '未激活机看起来能当原装过手，但激活状态可能事后被空中改掉。这不是当时验机一定能看见的供货瑕疵。',
        salesMode: '卖给档口时按原装收；过几天空中激活后，档口会按已激活机来追，要求退钱。当时显示原装，不够作为出货确认。',
        pricePattern: '这次不写价。差价再好看也不能覆盖事后追退。潮收汇报价只记账，不授权过手。',
        riskPoints: `${freezeMarker}。OPPO、VIVO 未激活机撸出去时显示原装，卖了过几天可能被空中激活，人家档口会找上门退钱。这是事后才爆的坑，不是当时屏幕上能验掉的。`,
        operatingDiscipline: `${freezeMarker}。这类未激活机暂时不能撸。后续官方/渠道政策还不清楚，政策清楚前不当过手货，也不因为当时显示原装就铺货。`,
        dataCaliber: '2026-09-30用户口述。没有点具体SKU和价格，不补造机型和报价。潮收汇可以继续记价，但不能把有报价写成可以撸。',
        experienceNotes: '撸的时候显示原装；卖了过几天空中激活，档口追退。太坑。同一条坑 OPPO 和 VIVO 都有。',
        decisionNotes: '决策时先当不能做。政策变化只追加带日期备注，不改写这次冻结，也不事后补写成已经可以撸或永远不能撸。',
        extra: {
          cognition_frozen_at: freezeDate,
          topic: 'ota_activation_after_pass_on',
          brands: ['OPPO', 'VIVO'],
          can_flip: false,
          reason: 'shows_original_then_ota_activates_then_stall_chargeback',
          policy_status: 'unclear',
          specific_skus: 'not_named'
        },
        note: `${freezeMarker}。用户口述整理：未激活机暂时不能撸，后续政策不清楚。`
      };

      for (const categoryName of categoryNames) {
        const category = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM categories WHERE name = ?',
          [categoryName]
        );
        if (!category) continue;

        const existing = await dbGet<{
          id: number;
          supply_mode: string | null;
          sales_mode: string | null;
          price_pattern: string | null;
          risk_points: string | null;
          operating_discipline: string | null;
          data_caliber: string | null;
          experience_notes: string | null;
          decision_notes: string | null;
          extra_json: string | null;
          note: string | null;
        }>(
          db,
          `SELECT id, supply_mode, sales_mode, price_pattern, risk_points, operating_discipline,
                  data_caliber, experience_notes, decision_notes, extra_json, note
           FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ''
             AND COALESCE(variant_name, '') = ''
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
           LIMIT 1`,
          [categoryName]
        );

        if (!existing) {
          await dbRun(
            db,
            `INSERT INTO category_profiles
              (category_id, category_name, object_name, variant_name, business_style, operation_scene,
               supply_mode, sales_mode, price_pattern, risk_points, operating_discipline, data_caliber,
               experience_notes, decision_notes, extra_json, status, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, '', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              'channel_spread',
              'observe_only',
              profileText.supplyMode,
              profileText.salesMode,
              profileText.pricePattern,
              profileText.riskPoints,
              profileText.operatingDiscipline,
              profileText.dataCaliber,
              profileText.experienceNotes,
              profileText.decisionNotes,
              JSON.stringify(profileText.extra),
              profileText.note
            ]
          );
          continue;
        }

        let extra: Record<string, unknown> = {};
        try {
          extra = JSON.parse(String(existing.extra_json || '{}')) as Record<string, unknown>;
        } catch {
          extra = {};
        }
        if (!extra.cognition_frozen_at) extra.cognition_frozen_at = freezeDate;
        if (!extra.topic) extra.topic = 'ota_activation_after_pass_on';

        await dbRun(
          db,
          `UPDATE category_profiles
           SET business_style = CASE WHEN COALESCE(business_style, '') = '' THEN ? ELSE business_style END,
               operation_scene = CASE WHEN COALESCE(operation_scene, '') = '' THEN ? ELSE operation_scene END,
               supply_mode = ?,
               sales_mode = ?,
               price_pattern = ?,
               risk_points = ?,
               operating_discipline = ?,
               data_caliber = ?,
               experience_notes = ?,
               decision_notes = ?,
               extra_json = ?,
               note = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [
            'channel_spread',
            'observe_only',
            appendOnce(existing.supply_mode, freezeMarker, profileText.supplyMode),
            appendOnce(existing.sales_mode, freezeMarker, profileText.salesMode),
            appendOnce(existing.price_pattern, freezeMarker, profileText.pricePattern),
            appendOnce(existing.risk_points, freezeMarker, profileText.riskPoints),
            appendOnce(existing.operating_discipline, freezeMarker, profileText.operatingDiscipline),
            appendOnce(existing.data_caliber, freezeMarker, profileText.dataCaliber),
            appendOnce(existing.experience_notes, freezeMarker, profileText.experienceNotes),
            appendOnce(existing.decision_notes, freezeMarker, profileText.decisionNotes),
            JSON.stringify(extra),
            appendOnce(existing.note, freezeMarker, profileText.note),
            existing.id
          ]
        );
      }
    }
  },
  {
    id: '20260930_002_elevate_popmart_secondary_zsiga_only',
    name: 'Elevate Pop Mart one tier to secondary; only Zsiga small-lot remains executable',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'annual_plan_items'))) return;

      const changeDate = '2026-09-30';
      const freezeMarker = `认知冻结日：${changeDate}`;
      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      const trackThesisAdd = `${freezeMarker}。赛道从试错升到次主线，因为目录和价格系统开始干活，不用凭记忆乱干。执行只限嘎子姐/向往之处小仓。哭娃、迪士尼、MOKOKO、福袋、Labubu通货补等其它品类暂时还不行，不跟升、不授权开仓。不把泡泡玛特整体升回主做。`;
      const trackReasonAdd = `${freezeMarker}。嘎子姐可以干了，虽然是小仓。整体从已降级恢复为生效中，动作改为只观察，避免其它品类被当成可以跟升。`;
      const trackPositionAdd = `${freezeMarker}。赛道升档不等于全品可做。唯一执行口子是 Zsiga / 向往之处小仓。其它泡泡玛特对象继续不主动加仓。`;
      const trackNoteAdd = `${freezeMarker}。升一档到次主线/只观察。系统开始干活。唯一可执行对象是向往之处小仓。`;
      const trackResumeAdd = `${freezeMarker}。其它品类要恢复执行，必须单独升对象，不因赛道升档自动跟升。`;

      const zsigaThesisAdd = `${freezeMarker}。对象从试错升到次主线，仍是轻仓参与/分层小仓。赛道升档不等于全品可做。不把泡泡玛特整体升回主做。`;
      const zsigaReasonAdd = `${freezeMarker}。嘎子姐可以干了，虽然是小仓。分层规则仍按 2026-09-12：禁止一次打满，520+ 第一层、500 附近第二层。其它品类暂时还不行。`;
      const zsigaNoteAdd = `${freezeMarker}。对象与赛道同升次主线。执行仍只限本对象小仓，禁止一次打满。其它泡泡玛特品类不授权。`;

      const insertChange = async (
        itemId: number,
        oldRole: string,
        newRole: string,
        oldAction: string,
        newAction: string,
        oldStatus: string,
        newStatus: string,
        reason: string,
        decisionNote: string,
        nextAction: string
      ) => {
        if (!(await migrationTableExists(db, 'annual_plan_item_changes'))) return;
        const existingChange = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM annual_plan_item_changes
           WHERE plan_item_id = ?
             AND change_date = ?
             AND COALESCE(reason, '') LIKE ?
           LIMIT 1`,
          [itemId, changeDate, `%${freezeMarker}%`]
        );
        if (existingChange) return;
        await dbRun(
          db,
          `INSERT INTO annual_plan_item_changes
            (plan_item_id, change_date, change_type, old_role, new_role, old_action, new_action,
             old_status, new_status, reason, trigger_condition, evidence_note, decision_note,
             next_action, created_at, updated_at)
           VALUES (?, ?, '升级', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            itemId,
            changeDate,
            oldRole,
            newRole,
            oldAction,
            newAction,
            oldStatus,
            newStatus,
            reason,
            '嘎子姐小仓可执行，系统开始按目录和价格干活，其它泡泡玛特品类仍不可做。',
            '用户 2026-09-30：年度计划把泡泡玛特提升一个档次；嘎子姐可以干了，虽然是小仓；其它品类暂时还不行。不改写 2026-09-12 分层价。',
            decisionNote,
            nextAction
          ]
        );
      };

      const trackItems = await dbAll<{
        id: number;
        current_role: string | null;
        current_action: string | null;
        current_status: string | null;
        thesis: string | null;
        current_reason: string | null;
        position_rule: string | null;
        resume_condition: string | null;
        note: string | null;
      }>(
        db,
        `SELECT id, current_role, current_action, current_status, thesis, current_reason,
                position_rule, resume_condition, note
         FROM annual_plan_items
         WHERE category = '泡泡玛特'
           AND object_name = '整体'
           AND COALESCE(is_deleted, 0) = 0`
      );

      for (const item of trackItems) {
        if (String(item.current_reason || '').includes(freezeMarker)) continue;
        await dbRun(
          db,
          `UPDATE annual_plan_items
           SET current_role = '次主线',
               current_action = '只观察',
               current_status = '生效中',
               thesis = ?,
               current_reason = ?,
               position_rule = ?,
               resume_condition = ?,
               note = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [
            appendOnce(item.thesis, freezeMarker, trackThesisAdd),
            appendOnce(item.current_reason, freezeMarker, trackReasonAdd),
            appendOnce(item.position_rule, freezeMarker, trackPositionAdd),
            appendOnce(item.resume_condition, freezeMarker, trackResumeAdd),
            appendOnce(item.note, freezeMarker, trackNoteAdd),
            item.id
          ]
        );
        await insertChange(
          item.id,
          item.current_role || '试错',
          '次主线',
          item.current_action || '轻仓参与',
          '只观察',
          item.current_status || '已降级',
          '生效中',
          `${freezeMarker}。泡泡玛特赛道升一档到次主线/只观察。系统开始干活。执行只限向往之处小仓，其它品类不跟升，不升回主做。`,
          '赛道升档是因为系统能干活、嘎子姐小仓可执行，不是全品授权。',
          '赛道按只观察。真正动手只看 Zsiga / 向往之处分层小仓。'
        );
      }

      const zsigaItems = await dbAll<{
        id: number;
        current_role: string | null;
        current_action: string | null;
        current_status: string | null;
        thesis: string | null;
        current_reason: string | null;
        note: string | null;
      }>(
        db,
        `SELECT id, current_role, current_action, current_status, thesis, current_reason, note
         FROM annual_plan_items
         WHERE category = '泡泡玛特'
           AND object_name IN ('Zsiga', '嘎子姐', '向往之处')
           AND COALESCE(is_deleted, 0) = 0`
      );

      for (const item of zsigaItems) {
        if (String(item.current_reason || '').includes(freezeMarker)) continue;
        await dbRun(
          db,
          `UPDATE annual_plan_items
           SET current_role = '次主线',
               current_action = '轻仓参与',
               current_status = '生效中',
               thesis = ?,
               current_reason = ?,
               note = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [
            appendOnce(item.thesis, freezeMarker, zsigaThesisAdd),
            appendOnce(item.current_reason, freezeMarker, zsigaReasonAdd),
            appendOnce(item.note, freezeMarker, zsigaNoteAdd),
            item.id
          ]
        );
        await insertChange(
          item.id,
          item.current_role || '试错',
          '次主线',
          item.current_action || '轻仓参与',
          '轻仓参与',
          item.current_status || '生效中',
          '生效中',
          `${freezeMarker}。嘎子姐/向往之处从试错升到次主线，仍轻仓参与。不改写 2026-09-12 分层价。不把泡泡玛特整体升回主做。`,
          '对象升档不等于一次打满，也不等于其它泡泡玛特品类可做。',
          '继续按分层小仓执行：第一层 520+ 少量占位，第二层 500 附近再加。禁止一次打满。'
        );
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-popmart-elevate-secondary-zsiga-only-20260930', CURRENT_TIMESTAMP,
                   '年度计划', 'update', '泡泡玛特', 'success', ?, NULL,
                   '/plan/annual', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            JSON.stringify({
              change: 'elevate-popmart-one-tier-zsiga-only',
              trackRole: '次主线',
              trackAction: '只观察',
              executableObject: 'Zsiga',
              positionStillLayered: true,
              otherSkusExecutable: false,
              notPromotedToMain: true
            })
          ]
        );
      }
    }
  },
  {
    id: '20261001_001_seed_dawawa_mega400_variants',
    name: 'Add Pop Mart object 大娃 with MEGA 400% 梵高博物馆杏花 and 漫漫花落-绒',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const objectName = '大娃';
      const variants = [
        {
          name: 'mega400%梵高博物馆杏花',
          spuId: '713221358640770544',
          query: 'MEGA ROYAL MOLLY 400% 梵高博物馆·杏花',
          externalName: 'MEGA ROYAL MOLLY 400% 梵高博物馆·杏花',
          note: '千岛 MEGA ROYAL MOLLY 400% 梵高博物馆·杏花。不要误接 1000%、SPACE MOLLY、向日葵、明信片、展示柜和周边。'
        },
        {
          name: 'mega400%漫漫花落-绒',
          spuId: '890886808303317137',
          query: 'MEGA ROYAL MOLLY 400% 漫缦花落-绒',
          externalName: 'MEGA ROYAL MOLLY 400% 漫缦花落-绒',
          note: '千岛 MEGA ROYAL MOLLY 400% 漫缦花落-绒。用户变体名按漫漫花落；不要误接 1000% 和周边。'
        }
      ];

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );
      await dbRun(
        db,
        'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [category.id, objectName]
      );
      const object = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, objectName]
      );
      if (!object) throw new Error('Failed to ensure object 大娃');
      await dbRun(
        db,
        'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [object.id]
      );

      const upsertMapping = async (input: {
        variant: { id: number; name: string };
        spuId: string;
        query: string;
        externalName: string;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'source_mappings'))) return;
        const externalMeta = JSON.stringify({ query: input.query, spu_id: input.spuId });
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'qiandao_popmart',
            '千岛泡泡玛特',
            input.spuId,
            input.externalName,
            externalMeta,
            category.id,
            object.id,
            input.variant.id,
            category.name,
            object.name,
            input.variant.name,
            'enabled',
            input.note
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            '千岛泡泡玛特',
            input.externalName,
            externalMeta,
            category.id,
            object.id,
            input.variant.id,
            category.name,
            object.name,
            input.variant.name,
            input.note,
            'qiandao_popmart',
            input.spuId
          ]
        );
      };

      for (const item of variants) {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [object.id, item.name]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [object.id, item.name]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.name}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );
        await upsertMapping({
          variant,
          spuId: item.spuId,
          query: item.query,
          externalName: item.externalName,
          note: item.note
        });
      }
    }
  },
  {
    id: '20261003_001_add_plan_archive_columns',
    name: 'Add is_archived/archived_at to buying_plans and selling_plans',
    run: async (db: any) => {
      for (const tableName of ['buying_plans', 'selling_plans']) {
        if (!(await migrationTableExists(db, tableName))) continue;
        await ensureMigrationColumn(db, tableName, 'is_archived', 'INTEGER NOT NULL DEFAULT 0');
        await ensureMigrationColumn(db, tableName, 'archived_at', 'TEXT');
        await dbExec(
          db,
          `CREATE INDEX IF NOT EXISTS idx_${tableName}_archive ON ${tableName}(is_archived, created_at DESC, id DESC)`
        );
      }
    }
  },
  {
    id: '20261007_001_add_signal_monitoring',
    name: 'Create signal monitoring tables (source / raw_signal / normalized_signal)',
    sql: `
      -- 线报监控：采集层。三个公开采集器共用一张源表。
      CREATE TABLE IF NOT EXISTS signal_source (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'html',
        base_url TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        collector_type TEXT NOT NULL,
        poll_interval INTEGER NOT NULL DEFAULT 60,
        min_request_interval INTEGER NOT NULL DEFAULT 5,
        priority TEXT NOT NULL DEFAULT 'A',
        note TEXT,
        last_success_at TEXT,
        last_error_at TEXT,
        last_error_message TEXT,
        last_collected_at TEXT,
        consecutive_failures INTEGER NOT NULL DEFAULT 0,
        disabled_reason TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      -- 原始采集数据：按 (source_key, dedupe_key) 唯一，重复采集只累加 seen_count，
      -- 保证「同一条线报被轮询抓到 2880 次」不会写成 2880 行，同时保留原始 JSON/HTML。
      CREATE TABLE IF NOT EXISTS raw_signal (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_id INTEGER NOT NULL,
        source_key TEXT NOT NULL,
        collector_source TEXT NOT NULL,
        origin_source TEXT NOT NULL DEFAULT '未知',
        external_id TEXT,
        normalized_signal_id INTEGER,
        title TEXT NOT NULL,
        content TEXT,
        url TEXT,
        published_at TEXT,
        first_collected_at TEXT NOT NULL,
        last_collected_at TEXT NOT NULL,
        seen_count INTEGER NOT NULL DEFAULT 1,
        raw_data TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        normalized_hash TEXT NOT NULL,
        dedupe_key TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE UNIQUE INDEX IF NOT EXISTS ux_raw_signal_source_dedupe
      ON raw_signal(source_key, dedupe_key);

      CREATE INDEX IF NOT EXISTS idx_raw_signal_published
      ON raw_signal(published_at DESC, id DESC);

      CREATE INDEX IF NOT EXISTS idx_raw_signal_origin
      ON raw_signal(origin_source, published_at DESC);

      CREATE INDEX IF NOT EXISTS idx_raw_signal_normalized
      ON raw_signal(normalized_signal_id);

      -- 归一线报：跨采集器合并后的唯一事件，是审核与分析的主表。
      CREATE TABLE IF NOT EXISTS normalized_signal (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        raw_signal_id INTEGER,
        dedupe_hash TEXT NOT NULL,
        origin_source TEXT NOT NULL DEFAULT '未知',
        title TEXT NOT NULL,
        content TEXT,
        url TEXT,
        deal_url TEXT,
        published_at TEXT,
        first_seen_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        first_seen_source TEXT NOT NULL,
        source_count INTEGER NOT NULL DEFAULT 1,
        collectors_json TEXT NOT NULL DEFAULT '[]',
        observations_json TEXT NOT NULL DEFAULT '[]',
        content_hash TEXT NOT NULL,
        normalized_hash TEXT NOT NULL,
        product_price_hash TEXT,
        product_name TEXT,
        sku TEXT,
        category_name TEXT,
        object_name TEXT,
        variant_name TEXT,
        platform TEXT,
        raw_price_text TEXT,
        buy_price REAL,
        coupon_price REAL,
        final_price REAL,
        quantity INTEGER,
        final_buy_price REAL,
        price_status TEXT NOT NULL DEFAULT 'unparsed',
        price_detail_json TEXT,
        keyword_tags TEXT,
        match_status TEXT NOT NULL DEFAULT 'unmatched',
        match_confidence REAL,
        matched_product_name TEXT,
        current_recycle_price REAL,
        recycle_price_updated_at TEXT,
        recycle_source TEXT,
        recycle_confidence REAL,
        gross_spread REAL,
        gross_margin_rate REAL,
        profit_status TEXT NOT NULL DEFAULT 'UNMATCHED',
        account_requirement TEXT DEFAULT '未知',
        account_risk TEXT NOT NULL DEFAULT 'UNKNOWN',
        region_requirement TEXT,
        qualification_requirement TEXT,
        purchase_limit TEXT,
        inventory_status TEXT,
        execution_level TEXT NOT NULL DEFAULT 'UNKNOWN',
        private_candidate INTEGER NOT NULL DEFAULT 0,
        review_status TEXT NOT NULL DEFAULT 'pending',
        review_verdict TEXT,
        review_note TEXT,
        reviewer TEXT,
        reviewed_at TEXT,
        outcome_status TEXT,
        actual_recycle_price REAL,
        actual_cost REAL,
        actual_profit REAL,
        outcome_note TEXT,
        expired_at TEXT,
        expiration_reason TEXT,
        opportunity_window_minutes INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE UNIQUE INDEX IF NOT EXISTS ux_normalized_signal_dedupe
      ON normalized_signal(dedupe_hash);

      CREATE INDEX IF NOT EXISTS idx_normalized_signal_review
      ON normalized_signal(review_status, profit_status, published_at DESC, id DESC);

      CREATE INDEX IF NOT EXISTS idx_normalized_signal_profit
      ON normalized_signal(profit_status, gross_spread DESC, id DESC);

      CREATE INDEX IF NOT EXISTS idx_normalized_signal_origin
      ON normalized_signal(origin_source, first_seen_at DESC);

      -- 阈值等运行参数，后台可配置（Rule 6：阈值不要写死）。
      CREATE TABLE IF NOT EXISTS signal_settings (
        setting_key TEXT PRIMARY KEY,
        setting_value TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      INSERT OR IGNORE INTO signal_settings (setting_key, setting_value, note) VALUES
        ('minimum_profit', '100', '理论空间达到该金额才算 HIGH_VALUE_CANDIDATE'),
        ('minimum_margin_rate', '0.05', '理论空间率达到该比例才算 HIGH_VALUE_CANDIDATE'),
        ('collector_enabled', '1', '线报采集调度总开关'),
        ('private_candidate_min_source_gap_minutes', '30', '首次发现后 N 分钟内仍未被其它采集器看到，才算私家车候选');

      INSERT OR IGNORE INTO signal_source
        (source_key, name, type, base_url, enabled, collector_type, poll_interval, min_request_interval, priority, note)
      VALUES
        ('xianbaoku', '线报酷', 'api', 'https://new.ixbk.net', 1, 'xianbaoku', 30, 5, 'S',
         '官方公开 JSON 接口，官方限制最快 5 秒一次。'),
        ('xb86', '86实时线报', 'html', 'https://v.jiujiuxb.com', 1, 'xb86', 60, 10, 'S',
         '公开列表页 + 详情页 og 元数据；不使用任何非公开接口。'),
        ('zuankeba', '赚客吧', 'html', 'https://www.zuankeba.cn', 1, 'zuankeba', 120, 20, 'A',
         '公开线报页 + 首页 JSON-LD ItemList；赚客吧推送服务本身是聚合，只作第三个时间观察点。');
    `
  },
  {
    id: '20261010_001_seed_zsiga_gingerbread_a_position_case',
    name: 'Seed Zsiga gingerbread missing A-position occupancy case without calling it a miss',
    run: async (db: any) => {
      const freezeDate = '2026-10-10';
      const marker = `认知冻结日：${freezeDate}`;
      const marketTitle = '2026 Zsiga姜饼人：没有A仓占位，现价不能写成踏空（进行中 V0.1）';
      const behaviorTitle = '姜饼人：1000附近该占A仓没占，现价不是补课口';
      const projectName = 'Zsiga姜饼人';

      const findPatternId = async (name: string) => {
        const row = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id LIMIT 1`,
          [name]
        );
        if (!row) throw new Error(`Required behavior pattern is missing: ${name}`);
        return row.id;
      };

      let marketReview: { id: number } | undefined;
      if (await migrationTableExists(db, 'market_reviews')) {
        marketReview = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM market_reviews
           WHERE is_deleted = 0 AND (title = ? OR project_name = ?)
           ORDER BY id LIMIT 1`,
          [marketTitle, projectName]
        );
        if (!marketReview) {
          await dbRun(
            db,
            `INSERT INTO market_reviews
              (title, track, project_name, review_date, market_type_preset,
               market_type_custom, summary_conclusion, short_lesson, background,
               market_start, market_evolution, key_turning_points, later_outcome,
               exposed_problem, extracted_lesson, note, is_deleted, created_at, updated_at)
             VALUES (?, '泡泡玛特', ?, ?, '自定义', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                     0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              marketTitle,
              projectName,
              freezeDate,
              '工艺复杂可观察 / 人为扫货 / 国内未补货 / 无A仓占位 / 进行中',
              '姜饼人工艺复杂、有承接，年度计划里可以观察，但本人没有在1000附近拿一两只做A仓占位。2026-10-09千岛价1793，官方原价399。这波也是人为扫上去的；国内没有补货、国外有货，国内何时补不知道。不太相信泡泡玛特会一直不补。现价再涨或再砸，都不能把这次写成绝对踏空——中间随时可能补货。核心只记A仓占位的重要性。',
              'A仓占位是观察盘的座位，不是去跟扫货。没有座位不能叫踏空，因为中间随时可能补货；现价更不能拿来补这个座位。',
              '一、当时看见什么\n\n姜饼人挂在泡泡玛特 / Zsiga / 姜饼人。年度计划口子：泡泡玛特整体只观察，唯一授权执行的是向往之处小仓；姜饼人可以观察，因为工艺复杂、有承接。线上没有姜饼人仓位。向往之处有A仓8个、均价约512。\n\n价格只使用生意库千岛日价，不是本人成交。官方原价399记在线上原价表（2026-10-03）。',
              '二、供给判断（冻结日仍成立）\n\n这波是人为扫上去的。国内没有补货，国外有货，国内什么时候补不知道。嘎子姐/向往之处经常补货，价上能看到：4月、7月少量补、8月周年庆补。姜饼人价格备注里没有国内补货，4月那次只有「人为拉盘 / 连续扫货拉升 / 开始砸了」。\n\n不太相信泡泡玛特会一直不补。Labubu已经证明：不是补不补，是有限补还能消化，还是变成系列级无限放。国内没补只说明后一条还没开枪，不证明永远不开枪。',
              '三、本地价格（截止2026-10-09，冻结日2026-10-10）\n\n姜饼人千岛日价：2026-03-30约965；4/1低点820；4/13–4/14从1345拉到1600（备注人为拉盘、连续扫货），4/17砸回966，那次砸没有国内补货备注。6/6真正低点858。950–1100从3月底落到8月中，窗口很长。9/6周年庆附近1111，国庆后加速：10/1的1427到10/9的1793，穿过4月拉盘高点1600。\n\n同系列没有一起疯：向往之处10/9为579（原价399，溢价约45%）；遇见的惊喜523。',
              '四、动作\n\n1000附近没有拿一两只做A仓占位。这是观察漏了座位，不是已经判断它不会涨。现价1793不去补这个座位，也不把空仓改写成踏空保护。',
              '五、当前不能下的结论\n\nV0.1不写结局：\n\n1. 不确认1793之后一定继续涨，也不确认一定砸回来；\n2. 不把没有A仓写成绝对踏空——万一中间国内补货，这个价会先被供给打穿；\n3. 不把4月1600那次砸外推成这次也会三天砸完，那次是扫货离场，这次还没有出现同类砸盘备注；\n4. 不把现价拿来补A仓，那是接扫货盘，不是占位；\n5. 不把姜饼人自动写成嘎子姐二代，也不把向往之处的A仓规则套过来授权开仓。',
              '观察盘没有A仓，后面无论涨还是补货砸，复盘都会拧巴：涨了像踏空，砸了又像躲过。A仓一两只的意义是座位和成本锚，不是去吃整段扫货。',
              '有承接、能观察的品，A仓占位有时比看对方向更重要。座位要在赔率还舒服的时候占；扫货把价顶上去之后，再补课就不是A仓了。',
              `版本：V0.1\n状态：进行中\n${marker}\n价格数据截止日：2026-10-09\n数据口径：本地/线上生意库千岛日价；官方原价399来自线上 original_price_records。国内未补、国外有货为本人判断，补货时间线未给姜饼人建过条目。\n本人立场：观察，未建姜饼人A仓。现价不追。后续国内补货、扫货离场或价格中枢变化只新增带日期记录，形成V0.2，不改写V0.1。`
            ]
          );
          marketReview = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM market_reviews WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
            [marketTitle]
          );
        }
      }

      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      let behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases
         WHERE is_deleted = 0 AND (title = ? OR project_name = ?)
         ORDER BY id LIMIT 1`,
        [behaviorTitle, projectName]
      );
      if (!behaviorCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES (?, 'self', ?, ?, 'first_hand', ?,
                   '泡泡玛特', ?, ?, ?, ?,
                   ?, ?, 'mixed', 'ongoing', 'boundary',
                   ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0,
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            behaviorTitle,
            '自己观察，未建姜饼人A仓',
            '千岛日价截止2026-10-09。官方原价399来自线上原价表。国内未补、国外有货、这波人为扫货为本人判断。未核验国外库存量和国内补货日期。',
            freezeDate,
            projectName,
            '姜饼人工艺复杂、有承接，计划里可以观察。1000附近窗口很长，没有拿一两只占A仓。向往之处同期有A仓。',
            '4月人为拉盘到1600后砸回966，那次没有国内补货备注。6/6低点858，950–1100持续到8月中。10/9千岛1793，约4.5倍原价399。国内仍未见补货记录。',
            '现价已经穿过4月拉盘高点，容易把空仓说成踏空。别人扫货赚钱时，最容易在1793补课。',
            '1000附近没有拿一两只做A仓占位。现价1793不追，不把空仓改写成踏空保护。原因是座位该在1000占，不是判断它一定涨或一定跌。',
            '截止2026-10-10，姜饼人仍在高位、国内仍未补。会不会掉不知道。这次失误是没有A仓占位，不是看错方向后的踏空账单。',
            '有承接的观察盘，A仓占位有时很重要：一两只是座位和成本锚。没有座位，涨了像踏空，中间一补货又像躲过，复盘会拧。现价不是补座位的地方。',
            '看懂「工艺复杂、国内薄、可能被扫」之后，在1000附近用一两只把座位占上。不追扫货盘。',
            '避免把没有A仓写成绝对踏空；避免用1793去补1000的座位；避免因为不太信官方会补，就把国内供给当成永远空白。',
            '适用于工艺复杂、国内供给薄、能观察但还不是主做的潮玩。不适用于通货补主力，也不把本案例写成现在可以开仓或必须追高。',
            JSON.stringify([
              '观察盘的A仓占位是座位，不是去跟扫货',
              '没有A仓不能叫绝对踏空，中间随时可能补货',
              '现价不是补A仓的地方'
            ]),
            marketReview ? 'market_review' : '',
            marketReview ? String(marketReview.id) : '',
            JSON.stringify({
              capturedBy: 'migration-20261010_001',
              sourceType: marketReview ? 'market_review' : '',
              sourceId: marketReview ? String(marketReview.id) : '',
              cognitionFrozenAt: freezeDate,
              participated: false,
              aPositionTaken: false,
              inventedPostMove: false
            }),
            JSON.stringify({
              basePriceLabel: '官方原价（线上 original_price_records，2026-10-03）',
              basePrice: 399,
              observedPriceLabel: '千岛日价（2026-06-06低点至2026-10-09）',
              observedPriceLow: 858,
              observedPriceHigh: 1793,
              priceSignalType: 'market_reference',
              conditionStack: [
                '工艺复杂有承接',
                '国内未补货',
                '国外有货',
                '人为扫货',
                '1000附近无A仓',
                '现价不追'
              ],
              buyerBreadth: 'concentrated',
              keyBuyerDependency: 'high',
              exitLiquidity: 'limited',
              verificationNote: '1793/858/1600/966均为千岛日价，不是本人成交。4月砸盘备注为人为拉盘后离场，不是国内补货。国内补货日期未知，不把「尚未补货」写成「不会补货」。'
            }),
            `版本：V0.1\n${marker}\n本人立场：观察，未建姜饼人A仓。\n后续国内补货或扫货离场只追加记录，不改写「1000该占位、现价不补课」。`
          ]
        );
        behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM behavior_cases WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
          [behaviorTitle]
        );
      }

      if (behaviorCase && await migrationTableExists(db, 'behavior_case_pattern_links')) {
        const links: Array<{ name: string; role: 'primary' | 'secondary' }> = [
          { name: '主动放弃与纪律优先', role: 'primary' },
          { name: '资金拉盘', role: 'secondary' },
          { name: '补货结构反转', role: 'secondary' },
          { name: '追高', role: 'secondary' }
        ];
        for (const link of links) {
          await dbRun(
            db,
            `INSERT OR IGNORE INTO behavior_case_pattern_links
              (case_id, pattern_id, role, note, created_at, updated_at)
             VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [behaviorCase.id, await findPatternId(link.name), link.role]
          );
        }
      }

      if (behaviorCase && await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES (?, CURRENT_TIMESTAMP, '人因案例库', 'create', ?, 'success', ?, ?,
                   '/review/human-cases', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            'audit-human-case-zsiga-gingerbread-a-position-20261010',
            behaviorTitle,
            JSON.stringify({
              version: 'V0.1',
              participated: false,
              aPositionTaken: false,
              primaryPattern: '主动放弃与纪律优先'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20261011_001_seed_pokemon_30th_and_popmart_coke_rocket',
    name: 'Add 宝可梦/30周年庆典统计 and 泡泡玛特/手办/复古可口可乐火箭摆件 with 千岛 mappings',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const asOf = '2026-10-11';

      const ensureCategory = async (name: string) => {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [name]
        );
        const row = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM categories WHERE name = ?',
          [name]
        );
        if (!row) throw new Error(`Failed to ensure category ${name}`);
        await dbRun(
          db,
          'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [row.id]
        );
        return row;
      };

      const ensureObject = async (categoryId: number, name: string) => {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [categoryId, name]
        );
        const row = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [categoryId, name]
        );
        if (!row) throw new Error(`Failed to ensure object ${name}`);
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [row.id]
        );
        return row;
      };

      const ensureVariant = async (objectId: number, name: string) => {
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [objectId, name]
        );
        const row = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [objectId, name]
        );
        if (!row) throw new Error(`Failed to ensure variant ${name}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [row.id]
        );
        return row;
      };

      const upsertMapping = async (input: {
        category: { id: number; name: string };
        object: { id: number; name: string };
        variant: { id: number; name: string };
        spuId: string;
        query: string;
        externalName: string;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'source_mappings'))) return;
        const externalMeta = JSON.stringify({ query: input.query, spu_id: input.spuId });
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'qiandao_popmart',
            '千岛泡泡玛特',
            input.spuId,
            input.externalName,
            externalMeta,
            input.category.id,
            input.object.id,
            input.variant.id,
            input.category.name,
            input.object.name,
            input.variant.name,
            'enabled',
            input.note
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            '千岛泡泡玛特',
            input.externalName,
            externalMeta,
            input.category.id,
            input.object.id,
            input.variant.id,
            input.category.name,
            input.object.name,
            input.variant.name,
            input.note,
            'qiandao_popmart',
            input.spuId
          ]
        );
      };

      const seedOralPrice = async (input: {
        categoryName: string;
        objectName: string;
        variantName: string;
        price: number;
        note: string;
      }) => {
        if (!(await migrationTableExists(db, 'price_records'))) return;
        await dbRun(
          db,
          `INSERT INTO price_records
             (date, category, object_name, variant, price, source, note, price_kind, created_at, updated_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
           WHERE NOT EXISTS (
             SELECT 1
             FROM price_records
             WHERE date = ?
               AND category = ?
               AND object_name = ?
               AND COALESCE(variant, '') = ?
           )`,
          [
            asOf,
            input.categoryName,
            input.objectName,
            input.variantName,
            input.price,
            '用户口述',
            input.note,
            'market_reference',
            asOf,
            input.categoryName,
            input.objectName,
            input.variantName
          ]
        );
      };

      const pokemon = await ensureCategory('宝可梦');
      const anniversary = await ensureObject(pokemon.id, '30周年庆典统计');
      const anniversaryVariant = await ensureVariant(anniversary.id, '30周年庆典统计');
      await upsertMapping({
        category: pokemon,
        object: anniversary,
        variant: anniversaryVariant,
        spuId: '1042229597409662992',
        query: '30thC 30周年庆典',
        externalName: '30thC 30周年庆典',
        note: '千岛 30thC 30周年庆典（宝可梦TCG）。不要误接冰箱贴、卡组、绘梦点睛、补充包和硬币套装。用户口述约390，对应千岛闪购附近。不改写 2026-09-24 观察案例。'
      });
      await seedOralPrice({
        categoryName: pokemon.name,
        objectName: anniversary.name,
        variantName: anniversaryVariant.name,
        price: 390,
        note: '2026-10-11 用户口述大约390。千岛对照 30thC 30周年庆典，当日闪购约398，不把闪购写成口述价。'
      });

      const popmart = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        ['泡泡玛特']
      );
      if (!popmart) throw new Error('Missing category 泡泡玛特');
      const figure = await ensureObject(popmart.id, '手办');
      const rocket = await ensureVariant(figure.id, '复古可口可乐火箭摆件');
      await upsertMapping({
        category: popmart,
        object: figure,
        variant: rocket,
        spuId: '1046009656108966651',
        query: 'MEGA SPACE MOLLY 复古可口可乐 火箭摆件',
        externalName: 'MEGA SPACE MOLLY 复古可口可乐 火箭摆件',
        note: '千岛 MEGA SPACE MOLLY 复古可口可乐 火箭摆件。不要误接 400%、1000%、装饰灯牌和搪胶脸可乐系列。用户口述约3655。'
      });
      await seedOralPrice({
        categoryName: popmart.name,
        objectName: figure.name,
        variantName: rocket.name,
        price: 3655,
        note: '2026-10-11 用户口述大约3655。千岛对照火箭摆件当日成交均价约3656，闪购更高，不把闪购写成口述价。'
      });
    }
  },
  {
    id: '20261011_002_record_qiandao_flash_buy_limit_change',
    name: 'Record Qiandao flash per-account buy-limit change from ~1% to 30, observed on 遇见的惊喜',
    run: async (db: any) => {
      const asOf = '2026-10-11';
      const marker = `2026-10-11补充：千岛闪购单号限购改为30`;
      const ruleTitle = '千岛闪购单号限购从约1%改为固定30只';
      const categoryName = '泡泡玛特';
      const seriesName = 'Zsiga';
      const variantName = '遇见的惊喜';
      const archiveName = `${seriesName} / ${variantName}`;

      const appendOnce = (current: unknown, key: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(key)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };

      if (await migrationTableExists(db, 'rule_experiences')) {
        const existingRule = await dbGet<{ id: number }>(
          db,
          'SELECT id FROM rule_experiences WHERE title = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1',
          [ruleTitle]
        );
        if (!existingRule) {
          await dbRun(
            db,
            `INSERT INTO rule_experiences
              (title, type, track, source_case, core_content, summary_conclusion, note,
               source_type, source_id, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              ruleTitle,
              '盘口微观结构',
              '泡泡玛特 / 千岛闪购',
              `${asOf} 用户口述。遇见的惊喜有人一号扫了30只，价格瞬间被拉上。`,
              '旧规则：千岛买娃按挂牌量约1%限购。出售500只以内，一个号最多买5只；出售600只最多买6只；出售700只最多买7只。新规则（用户2026-10-11观察）：不管出售多少只，一个号可以买30只。炒作侧少备号就能一次吃更深；拉盘更好拉，砸盘也更好砸，有利有弊。这是平台限购变更，不是供给或承接结论，也不构成买入许可。',
              '单号可扫深度从约1%挂牌量抬到固定30只。盘口瞬时冲击变大，备号成本下降。拉砸都更容易，不作方向判断。',
              '系统此前没有这条规则。扫货检测原先按5只一手数次估，单笔30会漏。价格跳升幅度未报，不补造。'
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'category_profiles')) {
        const variantProfile = await dbGet<{
          id: number;
          experience_notes: string;
          extra_json: string;
          note: string;
        }>(
          db,
          `SELECT id, experience_notes, extra_json, note
           FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ?
             AND COALESCE(variant_name, '') = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [categoryName, seriesName, variantName]
        );
        if (variantProfile) {
          let extra: Record<string, unknown> = {};
          try {
            extra = JSON.parse(String(variantProfile.extra_json || '{}')) || {};
          } catch {
            extra = {};
          }
          extra.qiandao_flash_buy_limit = {
            as_of: asOf,
            source: 'user_oral',
            old_rule: 'about 1% of listed qty (500->5, 600->6, 700->7)',
            new_rule: 'one account can buy 30 regardless of listed qty',
            observed_on: variantName,
            observed_event: 'one account swept 30, price jumped immediately',
            invented_price: false
          };
          await dbRun(
            db,
            `UPDATE category_profiles
             SET experience_notes = ?, extra_json = ?, note = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                variantProfile.experience_notes,
                marker,
                `${marker}。千岛闪购单号限购改为固定30只，不再跟挂牌量约1%走。有人刚才一号扫了30只遇见的惊喜，价格瞬间被拉上。拉盘更好拉，砸盘也更好砸。只记盘口规则，不改「只盯不买」，不补造跳升后的价格。`
              ),
              JSON.stringify(extra),
              appendOnce(variantProfile.note, marker, `${marker}。用户口述平台限购变更；不改写2026-09-26冻结结论。`),
              variantProfile.id
            ]
          );
        }

        const parent = await dbGet<{ id: number; experience_notes: string; decision_notes: string }>(
          db,
          `SELECT id, experience_notes, decision_notes
           FROM category_profiles
           WHERE category_name = ?
             AND COALESCE(object_name, '') = ''
             AND COALESCE(variant_name, '') = ''
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, id
           LIMIT 1`,
          [categoryName]
        );
        if (parent) {
          await dbRun(
            db,
            `UPDATE category_profiles
             SET experience_notes = ?, decision_notes = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                parent.experience_notes,
                marker,
                `${marker}。千岛买娃旧限购约等于挂牌量1%（500/5、600/6、700/7）；现在不论出售多少，一个号可买30只。备号需求下降，单号瞬时冲击变大。`
              ),
              appendOnce(
                parent.decision_notes,
                '千岛单号30只',
                '看千岛拉砸时先问单号还能吃多深。2026-10-11起按一号30只计，不再按旧的1%挂牌量。规则变更不等于可以追扫货盘。'
              ),
              parent.id
            ]
          );
        }
      }

      if (await migrationTableExists(db, 'product_archives')) {
        const archive = await dbGet<{ id: number; experience_note: string }>(
          db,
          `SELECT id, experience_note
           FROM product_archives
           WHERE archive_name = ? AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [archiveName]
        );
        if (archive) {
          await dbRun(
            db,
            `UPDATE product_archives
             SET experience_note = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              appendOnce(
                archive.experience_note,
                marker,
                `${marker}。平台闪购限购放宽后，有人一号扫了30只，价格瞬间被拉上。这是盘口冲击，不把扫货写成承接变硬，也不改只盯不买。跳升后的精确价未报，不补造。`
              ),
              archive.id
            ]
          );

          if (await migrationTableExists(db, 'product_archive_stages')) {
            const stageName = '千岛单号限购放宽后的扫货';
            const existingStage = await dbGet<{ id: number }>(
              db,
              `SELECT id FROM product_archive_stages
               WHERE archive_id = ? AND stage_name = ? AND COALESCE(is_deleted, 0) = 0
               LIMIT 1`,
              [archive.id, stageName]
            );
            if (!existingStage) {
              await dbRun(
                db,
                `INSERT INTO product_archive_stages
                  (archive_id, stage_name, time_text, stage_type, stage_summary, action_rule,
                   evidence_note, confidence, sort_order, note, is_deleted, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 'rough', ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [
                  archive.id,
                  stageName,
                  asOf,
                  '盘口规则 / 人为扫货',
                  '千岛闪购单号限购改为固定30只。有人刚才一号扫了30只遇见的惊喜，价格瞬间被拉上。拉盘更好拉，砸盘也更好砸。',
                  '只记录限购变更和这次扫货冲击。不把30只扫货写成买入许可，也不改品种档案的只盯不买。',
                  '2026-10-11用户口述。未报扫后精确价，不向日线补写。',
                  3,
                  '平台规则变更，适用于千岛闪购买娃，不单属于这一款。'
                ]
              );
            }
          }
        }
      }

      const rule = await dbGet<{ id: number }>(
        db,
        'SELECT id FROM rule_experiences WHERE title = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1',
        [ruleTitle]
      );
      if (rule && (await migrationTableExists(db, 'audit_logs'))) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES (?, CURRENT_TIMESTAMP, '规则经验', 'create', ?, 'success', ?, ?,
                   '/review/rule-experiences', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            'audit-rule-qiandao-flash-buy-limit-20261011',
            ruleTitle,
            JSON.stringify({
              asOf,
              oldRule: 'about 1% of listed qty',
              newRule: '30 per account',
              observedOn: variantName,
              inventedPrice: false
            }),
            String(rule.id)
          ]
        );
      }
    }
  },
  {
    id: '20261012_001_seed_popmart_starry_night_wish_tree',
    name: 'Add 泡泡玛特/福袋专属/星夜许愿树毛绒公仔挂件 with 千岛 mapping and oral price 2168',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const asOf = '2026-10-12';
      const categoryName = '泡泡玛特';
      const objectName = '福袋专属';
      const variantName = '星夜许愿树毛绒公仔挂件';
      const spuId = '802529831630726794';
      const query = '星夜许愿树毛绒公仔挂件';
      const externalName = '星夜许愿树毛绒公仔挂件';
      const mappingNote = '千岛 SKULLPANDA 星夜许愿树毛绒公仔挂件。不要误接不眠剧场「星夜之眸」、暗场、雾中人、光织园和其它毛绒挂件。用户口述约2168，对应当日成交均价。';
      const priceNote = '2026-10-12 用户口述大约2168。千岛对照星夜许愿树毛绒公仔挂件当日成交均价约2168.25。搜索列表另有2239，不把列表价写成口述价。';

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) throw new Error('Missing category 泡泡玛特');
      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );

      await dbRun(
        db,
        'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [category.id, objectName]
      );
      const object = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, objectName]
      );
      if (!object) throw new Error('Failed to ensure object 福袋专属');
      await dbRun(
        db,
        'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [object.id]
      );

      await dbRun(
        db,
        'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [object.id, variantName]
      );
      const variant = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
        [object.id, variantName]
      );
      if (!variant) throw new Error('Failed to ensure variant 星夜许愿树毛绒公仔挂件');
      await dbRun(
        db,
        'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [variant.id]
      );

      if (await migrationTableExists(db, 'source_mappings')) {
        const externalMeta = JSON.stringify({ query, spu_id: spuId });
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'qiandao_popmart',
            '千岛泡泡玛特',
            spuId,
            externalName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            'enabled',
            mappingNote
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            '千岛泡泡玛特',
            externalName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            mappingNote,
            'qiandao_popmart',
            spuId
          ]
        );
      }

      if (await migrationTableExists(db, 'price_records')) {
        await dbRun(
          db,
          `INSERT INTO price_records
             (date, category, object_name, variant, price, source, note, price_kind, created_at, updated_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
           WHERE NOT EXISTS (
             SELECT 1
             FROM price_records
             WHERE date = ?
               AND category = ?
               AND object_name = ?
               AND COALESCE(variant, '') = ?
           )`,
          [
            asOf,
            categoryName,
            objectName,
            variantName,
            2168,
            '用户口述',
            priceNote,
            'market_reference',
            asOf,
            categoryName,
            objectName,
            variantName
          ]
        );
      }
    }
  },
  {
    id: '20261013_001_seed_jianbao_price_task',
    name: 'Seed Jianbao daily price update task',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;

      const configJson = JSON.stringify({});
      await dbRun(
        db,
        `INSERT OR IGNORE INTO task_center_tasks
           (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'jianbao_price_update',
          '见宝价格更新',
          'price',
          'business',
          'jianbao_price_update',
          1,
          '16:20',
          'every_day',
          35,
          configJson,
          'pending',
          '每天下午抓取见宝商城成立以来日价格和公开窗成交，写入纪念钞/见宝'
        ]
      );
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET name = ?,
             task_type = ?,
             domain = ?,
             workspace = ?,
             enabled = 1,
             schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN ? ELSE schedule_time END,
             schedule_days = ?,
             priority = ?,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '见宝价格更新',
          'jianbao_price_update',
          'price',
          'business',
          '16:20',
          'every_day',
          35,
          '每天下午抓取见宝商城成立以来日价格和公开窗成交，写入纪念钞/见宝',
          'jianbao_price_update'
        ]
      );
    }
  },
  {
    id: '20261013_002_note_mid_high_open_hard_stop',
    name: 'Record commemorative mid-and-high open as an unconditional hard stop',
    run: async (db: any) => {
      const appendOnce = (current: unknown, marker: string, addition: string) => {
        const text = String(current || '').trim();
        if (text.includes(marker)) return text;
        return [text, addition].filter(Boolean).join('\n\n');
      };
      const marker = '2026-10 市场结构';
      const marketNote = `${marker}：纪念钞、纪念币现在参与的人里大学生居多。大学生抛货不计成本，能把盘砸死。币商因此很谨慎，人一多就不好控盘。低开可以看。中开、高开一律摁死。不讲题材，不讲前作，不讲有没有人接，不讲币商会不会护。`;

      if (await migrationTableExists(db, 'category_profiles')) {
        const profile = await dbGet<{ id: number; decision_notes: string }>(
          db,
          `SELECT id, decision_notes
           FROM category_profiles
           WHERE category_name = '纪念钞'
             AND COALESCE(object_name, '') = ''
             AND COALESCE(is_deleted, 0) = 0
           ORDER BY id ASC
           LIMIT 1`
        );
        if (profile) {
          await dbRun(
            db,
            `UPDATE category_profiles
             SET decision_notes = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [appendOnce(profile.decision_notes, marker, marketNote), profile.id]
          );
        }
      }

      if (await migrationTableExists(db, 'rule_experiences')) {
        const rule = await dbGet<{ id: number; note: string }>(
          db,
          `SELECT id, note
           FROM rule_experiences
           WHERE title = '低开可以看，中高开直接过'
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`
        );
        if (rule) {
          await dbRun(
            db,
            `UPDATE rule_experiences
             SET title = ?,
                 core_content = ?,
                 summary_conclusion = ?,
                 note = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
              '低开可以看，中高开一律摁死',
              '纪念钞、纪念币现在参与的人里大学生居多。大学生抛货不计成本，能把盘砸死。币商因此很谨慎，人一多就不好控盘。低开可以看，条件合适时用A仓先拿参与权。中开、高开一律摁死。不讲题材，不讲前作，不讲有没有人接，不讲币商会不会护，不讲有没有兜底。拿到货以后仍按短差价处理，不恋战。',
              '低开可以看。中开、高开一律摁死，不再找理由。',
              appendOnce(
                rule.note,
                marker,
                `${marker}：用户确认纪念钞、纪念币的中开不再观察，和中高开一起摁死。总铁律里的「中开先观察」仍只留给其它品类。`
              ),
              rule.id
            ]
          );
        }
      }
    }
  },
  {
    id: '20261016_001_seed_xiaoge_phone_task',
    name: 'Seed Xiaoge phone recycle price task',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;

      const configJson = JSON.stringify({ prefer_xiaoge: false });
      const message = '每天拉取小鸽回收价。只用二手成色回收价；没有回收价时任务失败，不使用销售报价。不新建对象，不覆盖近两天已有的其它来源。苹果手机只匹配已启用的型号和颜色。';
      await dbRun(
        db,
        `INSERT OR IGNORE INTO task_center_tasks
           (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'xiaoge_phone_price_update',
          '小鸽手机回收价格更新',
          'price',
          'business',
          'xiaoge_phone_price_update',
          1,
          '18:10',
          'every_day',
          36,
          configJson,
          'pending',
          message
        ]
      );
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET name = ?,
             task_type = ?,
             domain = ?,
             workspace = ?,
             enabled = 1,
             schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN ? ELSE schedule_time END,
             schedule_days = ?,
             priority = ?,
             config_json = CASE
               WHEN config_json IS NULL OR config_json = '' OR config_json = '{}' THEN ?
               ELSE config_json
             END,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '小鸽手机回收价格更新',
          'xiaoge_phone_price_update',
          'price',
          'business',
          '18:10',
          'every_day',
          36,
          configJson,
          message,
          'xiaoge_phone_price_update'
        ]
      );
    }
  },
  {
    id: '20261017_001_drop_position_batch_amount',
    name: 'Drop legacy position_batches.batch_amount',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'position_batches'))) return;

      const columns = await dbAll<any>(db, 'PRAGMA table_info(position_batches)');
      const hasBatchAmount = columns.some((column: any) => column.name === 'batch_amount');
      if (!hasBatchAmount) return;

      const hasBatchCost = columns.some((column: any) => column.name === 'batch_cost');
      if (!hasBatchCost) {
        await ensureMigrationColumn(db, 'position_batches', 'batch_cost', 'REAL');
      }

      await dbRun(
        db,
        `UPDATE position_batches
         SET batch_cost = batch_amount
         WHERE batch_cost IS NULL
           AND batch_amount IS NOT NULL`
      );
      await dbExec(db, 'ALTER TABLE position_batches DROP COLUMN batch_amount');
    }
  },
  {
    id: '20261019_001_seed_yidun_slider_debug_case',
    name: 'Record the Yidun slider close-out as a validated technical case',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'opinion_records'))) return;
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;

      const title = '易盾滑块：缺口对不上是六个独立的坑';
      const opinionDate = '2026-10-19';
      const summary = '缺口对不上不是一句代码不行。六个坑各自都能让结果永远对不上，分开测完，两个匹配器意见一致的图一次通过。';
      const originalOpinion = '当年缺口总是对不上，看起来像匹配代码不行。';
      const judgmentBasis = [
        '1. 灰度匹配找缺口会被背景带偏。高亮背景把匹配拉偏，换成边缘匹配才对得上。',
        '2. 滑块有一段固定死区。标定下来，拼图位移等于鼠标位移减去这段死区，全程恒定。',
        '3. 微调必须用鼠标增量。用绝对坐标会来回振荡，差一截时纹丝不动。',
        '4. 失败后鼠标停在验证条上，再悬停不会弹出验证。要先移开，再悬停。',
        '5. 自动化浏览器会自报 webdriver。距离和轨迹都对，环境不像人，照样不过。',
        '6. 杂乱背景下单个匹配器会飘。边缘和灰度一起投票，分歧大就刷新换一张；两个意见统一再动手。刷新不花钱。'
      ].join('\n');
      const interpretation = '价值不在过了这一次验证，而在排障顺序：先分开问距离对不对、轨迹真不真、环境像不像人，再动手。不在六个坑没拆开的时候调参。';
      const validationResult = '2026-10-19 结案。双投票没有分歧的图，指令 150px，实测落点 149.5px，一次通过。';
      const validationNote = '六个坑都是当天分开测出来的，不是事后把成功倒推成一个原因。留档在本机 captcha-lab，案例只记结论和卡点。';

      let opinion = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM opinion_records WHERE title = ? AND track = '技术' AND is_deleted = 0 ORDER BY id LIMIT 1`,
        [title]
      );
      if (!opinion) {
        await dbRun(
          db,
          `INSERT INTO opinion_records
            (title, track, person_name, source_platform, opinion_date, validation_status,
             summary_result, original_opinion, judgment_basis, my_interpretation,
             validation_result, validation_note, validation_date, person_observation, note,
             is_deleted, created_at, updated_at)
           VALUES (?, '技术', '继光', '本地实测', ?, 'validated',
                   ?, ?, ?, ?,
                   ?, ?, ?, ?, ?,
                   0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            opinionDate,
            summary,
            originalOpinion,
            judgmentBasis,
            interpretation,
            validationResult,
            validationNote,
            opinionDate,
            '目标是易盾滑块。做法是边缘匹配、轨迹模拟、抹掉自动化指纹。卡了多年，今天按变量拆开后翻篇。',
            '技术类结案。这是案例库里第一条技术排障记录，用来证明先分离变量、再动手。'
          ]
        );
        opinion = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM opinion_records WHERE title = ? AND track = '技术' AND is_deleted = 0 ORDER BY id LIMIT 1`,
          [title]
        );
      }
      if (!opinion) return;

      const existingCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
        [title]
      );
      if (existingCase) return;

      const sourceSnapshot = {
        sourceType: 'opinion_record',
        sourceId: String(opinion.id),
        moduleLabel: '观点记录',
        title,
        track: '技术',
        validationStatus: 'validated',
        readiness: 'ready',
        capturedAt: opinionDate
      };
      await dbRun(
        db,
        `INSERT INTO behavior_cases
          (title, origin_type, subject_alias, source_note, evidence_level, case_date,
           track, project_name, background, visible_information, pressure_context,
           action_taken, result, action_quality, outcome_type, evidence_role,
           self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
           linked_rule_refs_json, source_type, source_id, source_snapshot_json,
           note, is_deleted, created_at, updated_at)
         VALUES (?, 'self', '继光', ?, 'first_hand', ?,
                 '技术', '易盾滑块', ?, ?, ?,
                 ?, ?, 'good', 'unknown', 'positive',
                 ?, ?, ?, ?,
                 ?, 'opinion_record', ?, ?,
                 ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          title,
          '来源：观点记录 · 继光 · 本地实测。验证状态：validated。2026-10-19 事后验证通过。',
          opinionDate,
          '缺口总是对不上，拖了多年。表面像匹配写错了，实际上任意一个独立的坑都能让整段永远对不上。',
          judgmentBasis,
          '失败时最容易把六个原因揉成一次调参。距离、轨迹、环境没分开，调哪一个都像没生效。',
          '先分开测：距离用实测位移核对，轨迹用对位结果核对，环境用指纹核对。边缘和灰度两个匹配器一起投票，分歧大就换一张图，意见统一再滑。',
          validationResult,
          interpretation,
          '先分离变量，再动手。刷新换图不花钱，等两个匹配器一致比在一张分歧图上硬调便宜。',
          '避免在没确认是距离、轨迹还是环境之前连续调参；避免把一次对不上写成代码不行。',
          '适用于任何「结果对不上、原因有好几个」的闭环排障。不把这一条写成可以拿去接未授权的验证绕过。',
          JSON.stringify([
            '六个坑要分开证，不能揉成一次调参',
            '两个独立判断不一致时，先换样本，再动手',
            '距离、轨迹、环境一次只问一个'
          ]),
          String(opinion.id),
          JSON.stringify(sourceSnapshot),
          '版本：V0.1\n观点已验证后提炼。验证日 2026-10-19。本地留档 captcha-lab。'
        ]
      );

      const behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
        [title]
      );
      if (behaviorCase && await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES (?, CURRENT_TIMESTAMP, '人因案例库', 'create', ?, 'success', ?, ?,
                   '/review/human-cases', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            'audit-human-case-yidun-slider-20261019',
            title,
            JSON.stringify({ version: 'V0.1', track: '技术', source: 'opinion_record' }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20261019_002_seed_cmcc_h5_iphone_restock_case',
    name: 'Record the China Mobile H5 iPhone restock monitor as a validated technical case',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'opinion_records'))) return;
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;

      const title = '移动 H5 苹果补货：全加密链路打通，监控待命';
      const opinionDate = '2026-10-19';
      const summary = '移动 H5 苹果补货接口全程加密。顺着前端拦截器找到算法和密钥，请求和响应都能还原成明文。当前没有活动，监控已接上，放货或登录失效都会报警。';
      const originalOpinion = '接口抓出来全是密文，看着像拿不到补货状态。';
      const judgmentBasis = [
        '抓包看见请求和响应都是密文，明文不在页面上。',
        '顺着前端脚本找到发出请求前的拦截器，密钥写在前端里。',
        '算法是 AES-256-CBC，请求和响应都能还原成明文。',
        '这是加密参数定位的标准路径：先找拦截器，再还原明文，不是对着密文猜。'
      ].join('\n');
      const interpretation = '含金量在定位，不在某一次刚好解出来。全加密先问密钥和算法藏在前端哪一层，找到再还原。还原之后才能谈监控。';
      const validationResult = '2026-10-19 全链路通了：解析刚抓到的请求，发出去，解密响应。当前 data 为空，表示没有活动。监控进入待命。';
      const validationNote = '待命规则：data 从空变成非空就是放货，立刻提醒；连续失败 3 次，多半是登录态过期，也提醒。密钥和请求原文不写进案例。登录态过期后换一条新抓的请求即可，监控代码不用改。';

      let opinion = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM opinion_records WHERE title = ? AND track = '技术' AND is_deleted = 0 ORDER BY id LIMIT 1`,
        [title]
      );
      if (!opinion) {
        await dbRun(
          db,
          `INSERT INTO opinion_records
            (title, track, person_name, source_platform, opinion_date, validation_status,
             summary_result, original_opinion, judgment_basis, my_interpretation,
             validation_result, validation_note, validation_date, person_observation, note,
             is_deleted, created_at, updated_at)
           VALUES (?, '技术', '继光', '本地实测', ?, 'validated',
                   ?, ?, ?, ?,
                   ?, ?, ?, ?, ?,
                   0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            opinionDate,
            summary,
            originalOpinion,
            judgmentBasis,
            interpretation,
            validationResult,
            validationNote,
            opinionDate,
            '目标是移动 H5 的苹果手机补货。链路是抓包、前端脚本、拦截器、还原双向明文。今天在真实接口上做通了。',
            '技术类第二条。接在易盾滑块那条排障记录后面，这条记的是加密参数定位。'
          ]
        );
        opinion = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM opinion_records WHERE title = ? AND track = '技术' AND is_deleted = 0 ORDER BY id LIMIT 1`,
          [title]
        );
      }
      if (!opinion) return;

      const existingCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
        [title]
      );
      if (existingCase) return;

      const sourceSnapshot = {
        sourceType: 'opinion_record',
        sourceId: String(opinion.id),
        moduleLabel: '观点记录',
        title,
        track: '技术',
        validationStatus: 'validated',
        readiness: 'ready',
        capturedAt: opinionDate
      };
      await dbRun(
        db,
        `INSERT INTO behavior_cases
          (title, origin_type, subject_alias, source_note, evidence_level, case_date,
           track, project_name, background, visible_information, pressure_context,
           action_taken, result, action_quality, outcome_type, evidence_role,
           self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
           linked_rule_refs_json, source_type, source_id, source_snapshot_json,
           note, is_deleted, created_at, updated_at)
         VALUES (?, 'self', '继光', ?, 'first_hand', ?,
                 '技术', '移动 H5 苹果补货', ?, ?, ?,
                 ?, ?, 'good', 'unknown', 'positive',
                 ?, ?, ?, ?,
                 ?, 'opinion_record', ?, ?,
                 ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          title,
          '来源：观点记录 · 继光 · 本地实测。验证状态：validated。2026-10-19 事后验证通过。',
          opinionDate,
          '移动 H5 苹果补货接口全程加密。页面上看不到库存，抓包也只有密文，容易停在「解不开」。',
          judgmentBasis,
          '密文摆在面前时，最容易对着报文猜，或者把整段加密当成解不了。登录态还会过期，监控如果没有失败报警，会静静停掉。',
          '先定位前端拦截器里的算法和密钥，把请求和响应都还原成明文。确认当前没有活动之后，接上轮询：放货提醒，连续失败也提醒。',
          validationResult,
          interpretation,
          '全加密先找前端拦截器，确认算法和密钥，再还原明文。监控要同时盯「有货」和「登录态失效」。',
          '避免对着密文猜；避免只在放货时报警、登录态过期了却不响。',
          '适用于接口全加密、明文逻辑藏在前端拦截器里的定位。案例不记录密钥和请求原文。',
          JSON.stringify([
            '全加密先找前端拦截器，不对着密文猜',
            '请求和响应都还原成明文，才算链路打通',
            '监控同时盯放货和登录态失效'
          ]),
          String(opinion.id),
          JSON.stringify(sourceSnapshot),
          '版本：V0.1\n观点已验证后提炼。验证日 2026-10-19。当前无活动，监控待命。'
        ]
      );

      const behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id FROM behavior_cases WHERE title = ? AND is_deleted = 0 ORDER BY id LIMIT 1`,
        [title]
      );
      if (behaviorCase && await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES (?, CURRENT_TIMESTAMP, '人因案例库', 'create', ?, 'success', ?, ?,
                   '/review/human-cases', 'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            'audit-human-case-cmcc-h5-iphone-20261019',
            title,
            JSON.stringify({ version: 'V0.1', track: '技术', source: 'opinion_record' }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20261023_001_xiaoge_t1_backfill',
    name: 'Switch Xiaoge daily task to history backfill',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;
      const row = await dbGet<any>(
        db,
        `SELECT config_json FROM task_center_tasks WHERE task_key = ?`,
        ['xiaoge_phone_price_update']
      );
      if (!row) return;
      let config: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(String(row.config_json || '{}'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) config = parsed;
      } catch {
        config = {};
      }
      config.prefer_xiaoge = false;
      config.backfill_days = 3;
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET config_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [JSON.stringify(config), 'xiaoge_phone_price_update']
      );
    }
  },
  {
    id: '20261024_001_seed_foxconn_leverage_swing_tail_case',
    name: 'Record the Foxconn leverage swing as a short-tail discipline failure',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      const title = '工业富联杠杆波段：高胜率策略的尾部死亡';
      const caseDate = '2026-10-15';
      let behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_cases
         WHERE title = ? AND is_deleted = 0
         ORDER BY id
         LIMIT 1`,
        [title]
      );

      if (!behaviorCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES (?, 'other', ?, ?, 'second_hand', ?,
                   '股票', '工业富联（601138）', ?, ?, ?,
                   ?, ?, 'bad', 'loss', 'negative',
                   ?, ?, ?, ?, ?, 'trading_manual_todo', '675', ?,
                   '{}', ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            '狗头',
            '人物在观点记录里，称呼狗头，价值投资向博主。价格用公开行情：2026-06-03 高点 81.05，2026-10-15 低点 46.9。仓位、融资倍数和成交单据没有，按用户观察记录。交易侧手册待办 #675 只留规则和指针。',
            caseDate,
            '打法是价值滤镜选大票：流动性好、价格不离谱，然后重仓猛干，有时加融资，赚一两个点就收，看错了立马跑。历史胜率很高。交易侧把这套打法记成实验区价投体系的原型来源，并且已经改造过。本案例记的是改造前那套打法，在一段趋势里怎么死掉。',
            '工业富联 601138。2026-06-03 见顶 81.05，2026-10-15 最低 46.9，从高点回撤 42.1%。10-08 到 10-15 这一周加速 15.8%，和交易系统大盘 DEEP_CRASH / L1 同一周。此前几段波段是吃到的。没有账户级成交记录。',
            '连续下跌里，每天的跌幅都小到还能扛，「是不是错了」一直模糊。等亏大了，认错的成本已经下不去手。退出触发器是信心，信心是滞后的情绪，卖出落在接近坑底的位置。外面没有环境层：板块整体下沉时，前几段赚的是波动，最后一次还的是趋势。',
            '价值滤镜进场，重仓，有时融资。赚一两个点即收手。本轮连续下跌中，「看错立马跑」没有按天执行，纪律逐日松动。信心崩溃后，在接近坑底的位置割肉离场。',
            '小目标上的高胜率被一次大亏吃掉。卖点在低位区域。融资加重仓，把一次本来还能恢复的错误放大成下不了手的亏损。',
            '如果是我，退出线在进场前写死，到线就走，不交给当天的信心。高胜率只说明目标小，不说明亏损端安全。环境层不过，单票波段不做重仓，也不加融资。',
            '赚一两个点就收、看错就跑，这两条作为事前规则仍然留着。留的前提是规则在冷静时写死，并且单票外面还有环境层。',
            '避免用历史胜率证明体系安全。避免在阴跌里用「还能扛」把退出日往后拖。避免用信心当卖出触发器。避免在整体下沉的环境里，用融资加重仓去做没有环境层的波段。',
            '这是杠杆纪律事故，不是工业富联的质地结论，也不改交易侧下杀和错杀的鉴别。价格是公开行情；人的仓位、融资和成交是用户观察，没有账户单据。不把本案例写成可以去抄这轮的底。',
            JSON.stringify([
              '退出规则事前写死、机械执行，不能交给临场信心',
              '高胜率不等于安全，要看亏损端',
              '杠杆、短尾、无环境层三样凑齐就是定时炸弹',
              '交易手册待办 #675 存活规则，本案例是活体论证'
            ]),
            JSON.stringify({
              capturedBy: 'migration-20261024_001',
              sourceType: 'trading_manual_todo',
              sourceId: '675',
              moduleLabel: '交易手册待办',
              subjectAlias: '狗头',
              opinionRecordPerson: '狗头',
              capturedAt: '2026-10-24',
              verificationStatus: 'second_hand',
              documentedClaims: [
                '601138 于 2026-06-03 见顶 81.05',
                '2026-10-15 最低 46.9，较高点 -42.1%',
                '2026-10-08 至 2026-10-15 一周 -15.8%，与 DEEP_CRASH / L1 同一周'
              ],
              unverifiedClaims: [
                '具体仓位、融资倍数和割肉成交价'
              ],
              pointer: '交易侧 #675 只留规则和指针，完整叙事在本案例'
            }),
            '版本：V0.1\n2026-10-24 落账。交易手册待办 #675 同日写入存活规则论证，并指回本案例。不新开菜单。'
          ]
        );
        behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_cases
           WHERE title = ? AND is_deleted = 0
           ORDER BY id
           LIMIT 1`,
          [title]
        );
      }

      if (!behaviorCase) {
        throw new Error('Foxconn leverage swing tail case could not be created');
      }

      const patternLinks = [
        { name: '没有退出机制', role: 'primary' },
        { name: '连续盈利后的自信膨胀', role: 'secondary' },
        { name: '沉没成本绑架决策', role: 'secondary' }
      ];
      for (const link of patternLinks) {
        const pattern = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id
           LIMIT 1`,
          [link.name]
        );
        if (!pattern) {
          throw new Error(`Required behavior pattern is missing: ${link.name}`);
        }
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_case_pattern_links
            (case_id, pattern_id, role, note, created_at, updated_at)
           VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [behaviorCase.id, pattern.id, link.role]
        );
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-foxconn-leverage-swing-20261024', CURRENT_TIMESTAMP,
                   '人因案例库', 'create', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              version: 'V0.1',
              originType: 'other',
              evidenceLevel: 'second_hand',
              actionQuality: 'bad',
              outcomeType: 'loss',
              primaryPattern: '没有退出机制',
              tradingManualTodo: '675'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20261031_001_seed_chuang_etf_cost_exit_boundary_case',
    name: 'Record dual-innovation ETF cost-advantage vs terminal exit boundary case',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'behavior_cases'))) return;
      if (!(await migrationTableExists(db, 'behavior_patterns'))) return;
      if (!(await migrationTableExists(db, 'behavior_case_pattern_links'))) return;

      await dbRun(
        db,
        `INSERT OR IGNORE INTO behavior_patterns
          (name, axis, category, summary, trigger_phrases_json, observable_actions_json,
           mechanism, risk_chain, counter_question, protective_action, positive_counterpart,
           maturity, status, sort_order, note, is_deleted, created_at, updated_at)
         VALUES ('成本优势放松退出纪律', 'human', 'execution_error', ?, ?, ?, ?, ?, ?, ?, ?,
                 'candidate', 'active', 180, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          '因为入场成本低、当前仍盈利，就放松高点附近的退出或利润保护规则，把成本优势当成可以无限回吐浮盈的许可证。',
          JSON.stringify([
            '成本够低还能扛',
            '现在还是赚的',
            '低成本不怕回撤',
            '一直拿着就行'
          ]),
          JSON.stringify([
            '浮盈明显回吐仍不执行既定退出',
            '用成本优势解释持有',
            '把仍盈利当成动作正确',
            '下跌中继续按新低补仓且不设失效边界'
          ]),
          '低成本提高容错率，但不改变风险管理要求。用“现在仍然盈利”覆盖“从高点回撤很多”，会把利润保护从规则改成事后安慰。',
          '低位埋伏 → 年内大浮盈 → 末端加速或趋势转弱 → 因成本低不退出 → 浮盈大幅回吐 → 用仍盈利证明持有合理',
          '如果今天空仓，我还会按同一套退出规则处理这次末端加速吗？还是只因为成本低才允许利润继续回吐？',
          '末端加速达到既定触发条件时，按事前规则分批退出或利润保护；接受卖飞。成本价不能修改触发线，也不能取消重新入场评估。',
          '低频持有 + 末端利润保护',
          '观察案例模式，不自动沉淀为交易规则。只讨论低成本长期持有与末端退出纪律的边界，不判具体博主对错。'
        ]
      );

      const title = '双创ETF长期埋伏后的利润回撤：成本优势不能代替末端退出纪律';
      const caseDate = '2026-10-31';
      let behaviorCase = await dbGet<{ id: number }>(
        db,
        `SELECT id
         FROM behavior_cases
         WHERE title = ? AND is_deleted = 0
         ORDER BY id
         LIMIT 1`,
        [title]
      );

      if (!behaviorCase) {
        await dbRun(
          db,
          `INSERT INTO behavior_cases
            (title, origin_type, subject_alias, source_note, evidence_level, case_date,
             track, project_name, background, visible_information, pressure_context,
             action_taken, result, action_quality, outcome_type, evidence_role,
             self_response, learn_to_keep, learn_to_avoid, applicability_boundary,
             linked_rule_refs_json, source_type, source_id, source_snapshot_json,
             pricing_analysis_json, note, is_deleted, created_at, updated_at)
           VALUES (?, 'other', ?, ?, 'second_hand', ?,
                   'ETF', '双创ETF（代码待补）', ?, ?, ?,
                   ?, ?, 'unknown', 'unknown', 'boundary',
                   ?, ?, ?, ?, ?, '', '', ?, '{}', ?, 0,
                   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            '外部双创ETF博主',
            '来源类型：外部博主观察。证据等级：二手观察，部分数据待补。只根据公开展示操作和用户观察整理，不主动追问成本、收益或交易明细。当前裁决：观察案例，不判博主对错，不自动沉淀为交易规则。',
            caseDate,
            '一位博主约两年前开始布局双创ETF，持有成本相对较低。2026年市场先上涨后下跌，博主在整个过程中一直持有，没有明显操作。截至观察日，虽然净值已从年内高点出现较大回撤，但该双创ETF持仓仍然保持盈利。缺少ETF代码、实际成本、最大浮盈、当前收益率和最大回撤等精确数据，因此不评价具体收益高低，也不判断其操作是否最优。',
            '1. 博主入场较早，拥有明显的成本优势。\n2. 年内曾经出现较大浮盈，随后市场转弱，浮盈明显回吐。\n3. 当前仍然盈利，只能说明成本较低，不能证明从高点一直持有就是最佳路径。\n4. 当前结果尚未终结，后续可能修复，也可能继续回撤。\n5. 据用户观察，其打法偏左侧：双创ETF较早埋伏、长期持有，并接受较大浮盈回撤；在恒生科技指数持续走弱、不断创阶段新低时仍持续补仓。',
            '核心张力不是“还赚不赚钱”，而是低成本长期持有与末端利润保护之间的边界。左侧打法依赖长期闲置资金、较强回撤承受力、对标的长期逻辑的信念，以及持续补仓不影响生活与判断的资金条件；这并不等同于我们的系统打法，也不能因为当前仍盈利就证明适合所有人。',
            '长期持有双创ETF，过程中没有明显兑现操作；浮盈从年内高点明显回吐后继续持有。公开信息不足以确认高点附近是否出现过可核验的末端加速四枪，也不足以复算具体收益。',
            '观察日时持仓仍盈利，但年内浮盈已明显回吐。结果未终结。本案例不把“仍盈利”解释为永久持有正确，也不把“年内回撤”解释为系统必然应全部清仓。',
            '如果是我们的系统：1）低位布局获得成本优势，但低成本只提高容错率；2）上涨过程中不预测顶部，继续观察趋势、扩散、拥挤和上涨质量；3）末端加速达到既定触发条件时，执行分批退出或利润保护，接受卖飞，不因“现在仍然盈利”取消信号；4）未触发则不因普通波动频繁买卖；5）退出后重新评估风险释放与结构修复，不因价格更低就立即买回。不因跌得多就自动补仓，左侧机会也需要明确资金预算和失效边界。',
            '吸收其能在低位提前埋伏、用长期资金换取成本优势的能力；也吸收“不同打法适合不同人”的对照意识。评价重点是资金期限、仓位、性格、风险承受力，以及最难时能否按同一套方式执行，而不是某一次谁赚得多。',
            '避免用成本优势放松退出规则；避免只看“现在仍然盈利”而忽略“从高点回撤很多”；避免把新低本身当成便宜而无限补仓；避免事后用结果倒推当时是否该退出；也避免因为一次回撤或一次成功就随意切换打法。',
            '本案例用于讨论“低成本长期持有”与“末端利润保护”的边界。适用于有成本优势的长期仓位是否执行既定退出纪律的复核。不产生买卖建议，不自动修改现有持有、退出或再入场规则。缺少精确价格、最大浮盈和末端加速信号记录时，不做收益复算，不评价具体操作对错。',
            JSON.stringify([
              '成本价不能修改末端退出触发线',
              '仍盈利与高点回撤可以同时成立',
              '末端加速触发后分批退出，接受卖飞',
              '下跌后重新评估再入场，不因更低就接'
            ]),
            JSON.stringify({
              capturedBy: 'migration-20261031_001',
              sourceType: 'external_blogger_observation',
              sourceEvidence: 'user_observation_of_public_operations',
              capturedAt: '2026-10-31',
              verificationStatus: 'second_hand_partial',
              decisionModes: ['利润保护', '退出纪律', '持有与末端加速的边界'],
              currentVerdict: 'observation_only',
              pendingEvidence: [
                'ETF代码及当时使用的观察口径',
                '大致布局日期和成本',
                '年内最高浮盈、当前收益率和最大回撤',
                '高点附近末端加速四枪的实际触发情况',
                '如果按系统退出，后续是否出现合格的再入场机会'
              ],
              styleContrast: {
                blogger: '左侧长期布局，接受浮盈回撤，弱市可继续补仓',
                system: '低频、资格、失效和存活；末端加速按规则保护利润；没机会可不参与'
              }
            }),
            '版本：V0.1\n2026-10-31 落账。观察案例，不判博主对错，不自动沉淀为交易规则。真正需要复核的是：末端加速信号当时是否出现、规则是否应当执行、执行后避免了多少回撤，以及重新入场成本是多少。'
          ]
        );
        behaviorCase = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_cases
           WHERE title = ? AND is_deleted = 0
           ORDER BY id
           LIMIT 1`,
          [title]
        );
      }

      if (!behaviorCase) {
        throw new Error('Dual-innovation ETF cost-exit boundary case could not be created');
      }

      const patternLinks = [
        { name: '成本优势放松退出纪律', role: 'primary' },
        { name: '没有退出机制', role: 'secondary' },
        { name: '贪婪与不兑现', role: 'secondary' }
      ];
      for (const link of patternLinks) {
        const pattern = await dbGet<{ id: number }>(
          db,
          `SELECT id
           FROM behavior_patterns
           WHERE name = ? AND is_deleted = 0 AND status = 'active'
           ORDER BY id
           LIMIT 1`,
          [link.name]
        );
        if (!pattern) {
          throw new Error(`Required behavior pattern is missing: ${link.name}`);
        }
        await dbRun(
          db,
          `INSERT OR IGNORE INTO behavior_case_pattern_links
            (case_id, pattern_id, role, note, created_at, updated_at)
           VALUES (?, ?, ?, '', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [behaviorCase.id, pattern.id, link.role]
        );
      }

      if (await migrationTableExists(db, 'audit_logs')) {
        await dbRun(
          db,
          `INSERT OR IGNORE INTO audit_logs
            (id, timestamp, module, action, target, status, detail, entity_id,
             path, domain, workspace, created_at, updated_at)
           VALUES ('audit-human-case-chuang-etf-cost-exit-20261031', CURRENT_TIMESTAMP,
                   '人因案例库', 'create', ?, 'success', ?, ?, '/review/human-cases',
                   'business', 'business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [
            title,
            JSON.stringify({
              version: 'V0.1',
              originType: 'other',
              evidenceLevel: 'second_hand',
              actionQuality: 'unknown',
              outcomeType: 'unknown',
              evidenceRole: 'boundary',
              primaryPattern: '成本优势放松退出纪律',
              currentVerdict: 'observation_only'
            }),
            String(behaviorCase.id)
          ]
        );
      }
    }
  },
  {
    id: '20261102_001_rename_cshrich_labels_to_changshenghong',
    name: 'Rename 潮收汇 source labels to 长盛鸿',
    run: async (db: any) => {
      const targets = [
        ['price_records', 'source'],
        ['task_center_tasks', 'name'],
        ['task_center_tasks', 'last_message'],
        ['task_center_runs', 'message'],
        ['task_center_runs', 'result_json'],
        ['market_reviews', 'background'],
        ['market_reviews', 'market_evolution'],
        ['market_reviews', 'note'],
        ['audit_logs', 'detail'],
        ['category_profiles', 'price_pattern'],
        ['category_profiles', 'data_caliber'],
        ['behavior_cases', 'note'],
        ['manual_todos', 'note'],
        ['normalized_signal', 'recycle_source']
      ];
      for (const [table, column] of targets) {
        if (!(await migrationTableExists(db, table))) continue;
        const columns = await dbAll<any>(db, `PRAGMA table_info(${quoteMigrationIdentifier(table)})`);
        if (!columns.some((item: any) => String(item.name) === column)) continue;
        const tableName = quoteMigrationIdentifier(table);
        const columnName = quoteMigrationIdentifier(column);
        await dbRun(
          db,
          `UPDATE ${tableName}
           SET ${columnName} = REPLACE(${columnName}, '潮收汇', '长盛鸿')
           WHERE ${columnName} LIKE '%潮收汇%'`
        );
      }
    }
  },
  {
    id: '20261105_001_bjhq_daily_checkin',
    name: 'Add Beijing Universal Resort daily check-in task',
    sql: `
      INSERT OR IGNORE INTO task_center_tasks
        (task_key, name, domain, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
      VALUES
        (
          'bjhq_daily_checkin',
          '北京环球签到',
          'business',
          'bjhq_daily_checkin',
          1,
          '09:15',
          'every_day',
          40,
          '{}',
          'pending',
          '每天自动完成北京环球度假区互动福利站签到；凭证读服务器环境变量'
        );

      UPDATE task_center_tasks
      SET task_type = 'bjhq_daily_checkin',
          domain = 'business',
          schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN '09:15' ELSE schedule_time END,
          schedule_days = 'every_day',
          config_json = CASE
            WHEN config_json IS NULL OR config_json = '' THEN '{}'
            ELSE config_json
          END,
          last_message = '每天自动完成北京环球度假区互动福利站签到；凭证读服务器环境变量',
          updated_at = CURRENT_TIMESTAMP
      WHERE task_key = 'bjhq_daily_checkin';
    `
  },
  {
    id: '20261116_001_seed_dawawa_clot_gangshangkaihua',
    name: 'Add 大娃 MEGA 400% CLOT 杠上开發 with official 1299 and Qiandao mapping',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const objectName = '大娃';
      const variantName = 'mega400%CLOT杠上开發';
      const spuId = '1061149482399307768';
      const query = 'MEGA SPACE MOLLY 400% CLOT 杠上开發';
      const externalName = 'MEGA SPACE MOLLY 400% CLOT 杠上开發';
      const mappingNote = '千岛 MEGA SPACE MOLLY 400% CLOT 杠上开發。不要误接 1000%、搪胶挂件、骰子挂件、拼插公仔、麻将套装和周边。';

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );
      await dbRun(
        db,
        'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [category.id, objectName]
      );
      const object = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
        [category.id, objectName]
      );
      if (!object) throw new Error('Failed to ensure object 大娃');
      await dbRun(
        db,
        'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [object.id]
      );

      await dbRun(
        db,
        'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [object.id, variantName]
      );
      const variant = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
        [object.id, variantName]
      );
      if (!variant) throw new Error(`Failed to ensure variant ${variantName}`);
      await dbRun(
        db,
        'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [variant.id]
      );

      if (await migrationTableExists(db, 'source_mappings')) {
        const externalMeta = JSON.stringify({ query, spu_id: spuId });
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'qiandao_popmart',
            '千岛泡泡玛特',
            spuId,
            externalName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            'enabled',
            mappingNote
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            '千岛泡泡玛特',
            externalName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            mappingNote,
            'qiandao_popmart',
            spuId
          ]
        );
      }

      if (await migrationTableExists(db, 'original_price_records')) {
        const existing = await dbGet<{ id: number }>(
          db,
          `SELECT id FROM original_price_records
           WHERE category_id = ?
             AND object_id = ?
             AND COALESCE(variant_id, 0) = ?
             AND original_price = ?
             AND COALESCE(is_deleted, 0) = 0
           LIMIT 1`,
          [category.id, object.id, variant.id, 1299]
        );
        if (!existing) {
          await dbRun(
            db,
            `INSERT INTO original_price_records
              (category_id, category_name, object_id, object_name, variant_id, variant_name,
               original_price, effective_date, source, reason, note, is_deleted, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
              category.id,
              categoryName,
              object.id,
              objectName,
              variant.id,
              variantName,
              1299,
              '2026-11-16',
              '官方原价',
              'MEGA SPACE MOLLY 400% CLOT 杠上开發官方原价',
              '2026-11-16 用户确认官方原价 1299。千岛对照 MEGA SPACE MOLLY 400% CLOT 杠上开發，不把 1000%、挂件和周边写成这一条。'
            ]
          );
        }
      }
    }
  },
  {
    id: '20261117_001_seed_hirono_xiaoye_and_zsiga_life_show_mini',
    name: 'Add 小野系列 7 SKUs and Zsiga 人生秀场 MINI可动人偶 5 SKUs with official prices and Qiandao mappings',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const zsigaMiniNote =
        'Zsiga 人生秀场系列MINI可动人偶。不要误接冰箱贴、胸针、迷你包、斜挎包、Q香、整盒端盒和其他隐藏款。';
      const items: Array<{
        objectName: string;
        variantName: string;
        spuId: string;
        query: string;
        originalPrice: number;
        mappingNote: string;
        originalReason: string;
        originalNote: string;
      }> = [
        {
          objectName: '小野系列',
          variantName: '人偶熊猫',
          spuId: '783543127687332752',
          query: '人偶熊猫',
          originalPrice: 199,
          mappingNote: '千岛 人偶熊猫，Hirono小野吊卡。不要误接 Molly 熊猫成都限定、萌粒熊猫人偶、咒术熊猫和诡乐园系列盲盒。',
          originalReason: '人偶熊猫官方原价',
          originalNote: '2026-11-17 用户确认官方原价 199。千岛对照 人偶熊猫，不把 Molly 熊猫、萌粒熊猫、咒术熊猫和诡乐园写成这一条。'
        },
        {
          objectName: '小野系列',
          variantName: '钢琴师',
          spuId: '863768861537766040',
          query: '小野钢琴师',
          originalPrice: 299,
          mappingNote: '千岛 钢琴师，Hirono小野吊卡。不要误接米卷夜曲钢琴师、海上钢琴师和服饰钢琴师。',
          originalReason: '钢琴师官方原价',
          originalNote: '2026-11-17 用户确认官方原价 299。千岛对照 小野钢琴师，不把米卷夜曲、海上钢琴师和服饰写成这一条。'
        },
        {
          objectName: '小野系列',
          variantName: 'Hirono×柯达联名吊卡',
          spuId: '989934114268289128',
          query: 'Hirono×柯达联名吊卡',
          originalPrice: 199,
          mappingNote: '千岛 Hirono×柯达联名吊卡，Hirono小野毛绒吊卡。不要误接 Hirono x Kodak咔哒 手办吊卡和 CHARMERA 周边。',
          originalReason: 'Hirono×柯达联名吊卡官方原价',
          originalNote: '2026-11-17 用户确认官方原价 199。千岛对照 Hirono×柯达联名吊卡毛绒，不把 Kodak咔哒 手办吊卡和 CHARMERA 写成这一条。'
        },
        {
          objectName: '小野系列',
          variantName: 'Hirono x Kodak咔哒',
          spuId: '1057027099774186587',
          query: 'Hirono x Kodak咔哒',
          originalPrice: 199,
          mappingNote: '千岛 Hirono x Kodak咔哒，Hirono小野手办吊卡。不要误接 Hirono×柯达联名吊卡毛绒、CHARMERA 周边和迪士尼咔哒。',
          originalReason: 'Hirono x Kodak咔哒官方原价',
          originalNote: '2026-11-17 用户确认官方原价 199。千岛对照 Hirono x Kodak咔哒 手办吊卡，不把柯达联名毛绒吊卡、CHARMERA 和迪士尼咔哒写成这一条。'
        },
        {
          objectName: '小野系列',
          variantName: '企鹅救生员',
          spuId: '1032649333553497791',
          query: '企鹅救生员',
          originalPrice: 199,
          mappingNote: '千岛 企鹅救生员，Hirono小野手办吊卡。不要误接 Peach Riot 救生员、APEACH 救生员和卡类救生员ver。',
          originalReason: '企鹅救生员官方原价',
          originalNote: '2026-11-17 用户确认官方原价 199。千岛对照 企鹅救生员，不把 Peach Riot、APEACH 和卡类救生员写成这一条。'
        },
        {
          objectName: '小野系列',
          variantName: '孙燕姿就在日落之后',
          spuId: '920961614566421393',
          query: '孙燕姿就在日落之后',
          originalPrice: 299,
          mappingNote: '千岛 孙燕姿就在日落之后，Hirono小野手办吊卡。不要误接孙燕姿坏天气大娃、演唱会门票和日落以后。',
          originalReason: '孙燕姿就在日落之后官方原价',
          originalNote: '2026-11-17 用户确认官方原价 299。千岛对照 孙燕姿就在日落之后，不把坏天气大娃、门票和日落以后写成这一条。'
        },
        {
          objectName: '小野系列',
          variantName: '暂泊',
          spuId: '1054479787956939934',
          query: '暂泊',
          originalPrice: 199,
          mappingNote: '千岛 暂泊，Hirono小野手办吊卡。不要误接暂泊-香囊挂件和暂泊-冰箱贴。',
          originalReason: '暂泊官方原价',
          originalNote: '2026-11-17 用户确认官方原价 199。千岛对照 暂泊手办吊卡，不把香囊挂件和冰箱贴写成这一条。'
        },
        {
          objectName: 'Zsiga',
          variantName: '放大的可爱',
          spuId: '1046001743705439447',
          query: '人生秀场系列MINI可动人偶 放大的可爱',
          originalPrice: 89,
          mappingNote: `千岛 放大的可爱，${zsigaMiniNote}`,
          originalReason: '放大的可爱官方原价',
          originalNote: '2026-11-17 用户确认官方原价 89。千岛对照 人生秀场系列MINI可动人偶 放大的可爱，不把冰箱贴、胸针、迷你包、斜挎包、Q香、整盒端盒和其他隐藏款写成这一条。'
        },
        {
          objectName: 'Zsiga',
          variantName: '忙碌的脑袋',
          spuId: '1046001330314852854',
          query: '人生秀场系列MINI可动人偶 忙碌的脑袋',
          originalPrice: 89,
          mappingNote: `千岛 忙碌的脑袋，${zsigaMiniNote}`,
          originalReason: '忙碌的脑袋官方原价',
          originalNote: '2026-11-17 用户确认官方原价 89。千岛对照 人生秀场系列MINI可动人偶 忙碌的脑袋，不把冰箱贴、胸针、迷你包、斜挎包、Q香、整盒端盒和其他隐藏款写成这一条。'
        },
        {
          objectName: 'Zsiga',
          variantName: '保留的期待',
          spuId: '1046001347494727741',
          query: '人生秀场系列MINI可动人偶 保留的期待',
          originalPrice: 89,
          mappingNote: `千岛 保留的期待，${zsigaMiniNote}`,
          originalReason: '保留的期待官方原价',
          originalNote: '2026-11-17 用户确认官方原价 89。千岛对照 人生秀场系列MINI可动人偶 保留的期待，不把冰箱贴、胸针、迷你包、斜挎包、Q香、整盒端盒和其他隐藏款写成这一条。'
        },
        {
          objectName: 'Zsiga',
          variantName: '雨后的天空',
          spuId: '1046001755516567810',
          query: '人生秀场系列MINI可动人偶 雨后的天空',
          originalPrice: 89,
          mappingNote: `千岛 雨后的天空，${zsigaMiniNote}`,
          originalReason: '雨后的天空官方原价',
          originalNote: '2026-11-17 用户确认官方原价 89。千岛对照 人生秀场系列MINI可动人偶 雨后的天空，不把冰箱贴、胸针、迷你包、斜挎包、Q香、整盒端盒和其他隐藏款写成这一条。'
        },
        {
          objectName: 'Zsiga',
          variantName: '很困的枕头',
          spuId: '1046001339978507924',
          query: '人生秀场系列MINI可动人偶 很困的枕头',
          originalPrice: 89,
          mappingNote: `千岛 很困的枕头，${zsigaMiniNote}`,
          originalReason: '很困的枕头官方原价',
          originalNote: '2026-11-17 用户确认官方原价 89。千岛对照 人生秀场系列MINI可动人偶 很困的枕头，不把冰箱贴、胸针、迷你包、斜挎包、Q香、整盒端盒和其他隐藏款写成这一条。'
        }
      ];

      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );

      const objectCache = new Map<string, { id: number; name: string }>();
      const ensureObject = async (objectName: string) => {
        const cached = objectCache.get(objectName);
        if (cached) return cached;
        await dbRun(
          db,
          'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [category.id, objectName]
        );
        const object = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, objectName]
        );
        if (!object) throw new Error(`Failed to ensure object ${objectName}`);
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [object.id]
        );
        objectCache.set(objectName, object);
        return object;
      };

      for (const item of items) {
        const object = await ensureObject(item.objectName);
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [object.id, item.variantName]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [object.id, item.variantName]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.objectName}/${item.variantName}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );

        if (await migrationTableExists(db, 'source_mappings')) {
          const externalMeta = JSON.stringify({ query: item.query, spu_id: item.spuId });
          await dbRun(
            db,
            `INSERT OR IGNORE INTO source_mappings
               (source_key, source_name, external_key, external_name, external_meta_json,
                category_id, object_id, variant_id, category_name, object_name, variant_name,
                status, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              'qiandao_popmart',
              '千岛泡泡玛特',
              item.spuId,
              item.variantName,
              externalMeta,
              category.id,
              object.id,
              variant.id,
              category.name,
              object.name,
              variant.name,
              'enabled',
              item.mappingNote
            ]
          );
          await dbRun(
            db,
            `UPDATE source_mappings
             SET source_name = ?,
                 external_name = ?,
                 external_meta_json = ?,
                 category_id = ?,
                 object_id = ?,
                 variant_id = ?,
                 category_name = ?,
                 object_name = ?,
                 variant_name = ?,
                 status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
                 note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE source_key = ? AND external_key = ?`,
            [
              '千岛泡泡玛特',
              item.variantName,
              externalMeta,
              category.id,
              object.id,
              variant.id,
              category.name,
              object.name,
              variant.name,
              item.mappingNote,
              'qiandao_popmart',
              item.spuId
            ]
          );
        }

        if (await migrationTableExists(db, 'original_price_records')) {
          const existing = await dbGet<{ id: number }>(
            db,
            `SELECT id FROM original_price_records
             WHERE category_id = ?
               AND object_id = ?
               AND COALESCE(variant_id, 0) = ?
               AND original_price = ?
               AND COALESCE(is_deleted, 0) = 0
             LIMIT 1`,
            [category.id, object.id, variant.id, item.originalPrice]
          );
          if (!existing) {
            await dbRun(
              db,
              `INSERT INTO original_price_records
                (category_id, category_name, object_id, object_name, variant_id, variant_name,
                 original_price, effective_date, source, reason, note, is_deleted, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [
                category.id,
                categoryName,
                object.id,
                object.name,
                variant.id,
                variant.name,
                item.originalPrice,
                '2026-11-17',
                '官方原价',
                item.originalReason,
                item.originalNote
              ]
            );
          }
        }
      }
    }
  },
  {
    id: '20261118_001_seed_baijiu_daxiang_yuejiu',
    name: 'Add 白酒 category with 大象悦酒 brand objects, product variants, mappings and 2026-11-18 quotes',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      let category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [ELEPHANT_WINE_CATEGORY_NAME]
      );
      if (!category) {
        await dbRun(
          db,
          'INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [ELEPHANT_WINE_CATEGORY_NAME]
        );
        category = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM categories WHERE name = ?',
          [ELEPHANT_WINE_CATEGORY_NAME]
        );
      }
      if (!category) throw new Error('Failed to ensure 白酒 category');

      await dbRun(
        db,
        "UPDATE categories SET tracking_mode = 'active', is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [category.id]
      );

      const objectCache = new Map<string, { id: number; name: string }>();
      const ensureObject = async (objectName: string) => {
        const cached = objectCache.get(objectName);
        if (cached) return cached;
        await dbRun(
          db,
          'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [category.id, objectName]
        );
        const object = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, objectName]
        );
        if (!object) throw new Error(`Failed to ensure object ${objectName}`);
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [object.id]
        );
        objectCache.set(objectName, object);
        return object;
      };

      for (const item of ELEPHANT_WINE_CATALOG) {
        const object = await ensureObject(item.objectName);
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [object.id, item.variantName]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [object.id, item.variantName]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.objectName}/${item.variantName}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );

        if (await migrationTableExists(db, 'source_mappings')) {
          const mappingNote = `大象悦酒 ${item.objectName} / ${item.externalName}，external_key=产品 id ${item.productId}。`;
          const externalMeta = JSON.stringify({
            product_id: item.productId,
            category_name: item.objectName,
            product_name: item.externalName
          });
          await dbRun(
            db,
            `INSERT OR IGNORE INTO source_mappings
               (source_key, source_name, external_key, external_name, external_meta_json,
                category_id, object_id, variant_id, category_name, object_name, variant_name,
                status, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              ELEPHANT_WINE_SOURCE_KEY,
              ELEPHANT_WINE_SOURCE_NAME,
              item.productId,
              item.externalName,
              externalMeta,
              category.id,
              object.id,
              variant.id,
              category.name,
              object.name,
              variant.name,
              'enabled',
              mappingNote
            ]
          );
          await dbRun(
            db,
            `UPDATE source_mappings
             SET source_name = ?,
                 external_name = ?,
                 external_meta_json = ?,
                 category_id = ?,
                 object_id = ?,
                 variant_id = ?,
                 category_name = ?,
                 object_name = ?,
                 variant_name = ?,
                 status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
                 note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE source_key = ? AND external_key = ?`,
            [
              ELEPHANT_WINE_SOURCE_NAME,
              item.externalName,
              externalMeta,
              category.id,
              object.id,
              variant.id,
              category.name,
              object.name,
              variant.name,
              mappingNote,
              ELEPHANT_WINE_SOURCE_KEY,
              item.productId
            ]
          );
        }

        if (item.price > 0 && (await migrationTableExists(db, 'price_records'))) {
          await dbRun(
            db,
            `INSERT INTO price_records
               (date, category, object_name, variant, price, source, note, price_kind, created_at, updated_at)
             SELECT ?, ?, ?, ?, ?, ?, ?, 'market_reference', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
             WHERE NOT EXISTS (
               SELECT 1
               FROM price_records
               WHERE date = ?
                 AND category = ?
                 AND object_name = ?
                 AND COALESCE(variant, '') = ?
                 AND COALESCE(source, '') = ?
             )`,
            [
              ELEPHANT_WINE_SNAPSHOT_DATE,
              category.name,
              object.name,
              variant.name,
              item.price,
              ELEPHANT_WINE_SOURCE_NAME,
              '',
              ELEPHANT_WINE_SNAPSHOT_DATE,
              category.name,
              object.name,
              variant.name,
              ELEPHANT_WINE_SOURCE_NAME
            ]
          );
        }
      }
    }
  },
  {
    id: '20261118_002_daxiang_yuejiu_task_and_clear_notes',
    name: 'Seed 大象悦酒 daily task and clear 涨跌 notes from 白酒 quotes',
    run: async (db: any) => {
      if (await migrationTableExists(db, 'price_records')) {
        await dbRun(
          db,
          `UPDATE price_records
           SET note = '',
               updated_at = CURRENT_TIMESTAMP
           WHERE source = ?
             AND category = ?
             AND COALESCE(note, '') LIKE ?`,
          [ELEPHANT_WINE_SOURCE_NAME, ELEPHANT_WINE_CATEGORY_NAME, '大象悦酒行情%']
        );
      }

      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;

      const message = '每天 18:00 后拉取大象悦酒白酒行情。无登录无加密；接口非 200 或行情为空时任务失败，不写空价。';
      await dbRun(
        db,
        `INSERT OR IGNORE INTO task_center_tasks
           (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'daxiang_yuejiu_price_update',
          '大象悦酒白酒行情更新',
          'price',
          'business',
          'daxiang_yuejiu_price_update',
          1,
          '18:20',
          'every_day',
          37,
          '{}',
          'pending',
          message
        ]
      );
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET name = ?,
             task_type = ?,
             domain = ?,
             workspace = ?,
             enabled = 1,
             schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN ? ELSE schedule_time END,
             schedule_days = ?,
             priority = ?,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '大象悦酒白酒行情更新',
          'daxiang_yuejiu_price_update',
          'price',
          'business',
          '18:20',
          'every_day',
          37,
          message,
          'daxiang_yuejiu_price_update'
        ]
      );
    }
  },
  {
    id: '20261119_001_split_snake_maotai_bottle_and_case',
    name: 'Split 蛇年茅台 bottle quotes off 原件 so 原件 follows source case price',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const category = await dbGet<{ id: number }>(
        db,
        'SELECT id FROM categories WHERE name = ?',
        [ELEPHANT_WINE_CATEGORY_NAME]
      );
      if (!category) return;
      const object = await dbGet<{ id: number }>(
        db,
        'SELECT id FROM objects WHERE category_id = ? AND name = ?',
        [category.id, '茅台']
      );
      if (!object) return;

      await dbRun(
        db,
        'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        [object.id, '蛇年茅台单瓶']
      );
      await dbRun(
        db,
        'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE object_id = ? AND name = ?',
        [object.id, '蛇年茅台单瓶']
      );

      if (!(await migrationTableExists(db, 'price_records'))) return;
      // 源站同一产品 252 今天改成整箱价；低于整箱口径的历史点是单瓶。
      await dbRun(
        db,
        `UPDATE price_records
         SET variant = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE category = ?
           AND object_name = ?
           AND COALESCE(variant, '') = ?
           AND CAST(price AS REAL) > 1
           AND CAST(price AS REAL) < 6000`,
        ['蛇年茅台单瓶', ELEPHANT_WINE_CATEGORY_NAME, '茅台', '蛇年茅台原件']
      );
    }
  },
  {
    id: '20261121_001_scale_aimaotai_kg_case_history',
    name: 'Scale 公斤茅台原件 bottle-era quotes to 6-bottle case prices',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'price_records'))) return;
      // 源站产品 235 在 2026-04-08 起改报原箱；此前挂在「公斤茅台原件」上的是单瓶价。
      await dbRun(
        db,
        `UPDATE price_records
         SET price = CAST(price AS REAL) * 6,
             updated_at = CURRENT_TIMESTAMP
         WHERE category = ?
           AND object_name = ?
           AND COALESCE(variant, '') = ?
           AND CAST(price AS REAL) > 1
           AND CAST(price AS REAL) < 8000`,
        [ELEPHANT_WINE_CATEGORY_NAME, '爱茅台', '公斤茅台原件']
      );
    }
  },
  {
    id: '20261123_001_qiandao_goclient_daily',
    name: 'Seed Qiandao goclient daily task for bid book and 365-day curve fill',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;

      const message = '每天 18:50 按启用映射抓千岛求购/在售和365天线，只补缺口，不覆盖已有价格。新加启用映射的品下次会自动铺齐。';
      const configJson = '{"task_timeout_minutes":45}';
      await dbRun(
        db,
        `INSERT OR IGNORE INTO task_center_tasks
           (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'qiandao_goclient_daily',
          '千岛求购与历史曲线日更',
          'price',
          'business',
          'qiandao_goclient_daily',
          1,
          '18:50',
          'every_day',
          36,
          configJson,
          'pending',
          message
        ]
      );
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET name = ?,
             task_type = ?,
             domain = ?,
             workspace = ?,
             enabled = 1,
             schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN ? ELSE schedule_time END,
             schedule_days = ?,
             priority = ?,
             config_json = CASE WHEN config_json IS NULL OR config_json = '' OR config_json = '{}' THEN ? ELSE config_json END,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '千岛求购与历史曲线日更',
          'qiandao_goclient_daily',
          'price',
          'business',
          '18:50',
          'every_day',
          36,
          configJson,
          message,
          'qiandao_goclient_daily'
        ]
      );
    }
  },
  {
    id: '20261123_002_seed_youpin_cs2',
    name: 'Seed CS2 circulating SKUs, Youpin mappings and daily quote task',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      let category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [YOUPIN_CS2_CATEGORY_NAME]
      );
      if (!category) {
        await dbRun(
          db,
          'INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [YOUPIN_CS2_CATEGORY_NAME]
        );
        category = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM categories WHERE name = ?',
          [YOUPIN_CS2_CATEGORY_NAME]
        );
      }
      if (!category) throw new Error('Failed to ensure CS2饰品 category');

      await dbRun(
        db,
        "UPDATE categories SET tracking_mode = 'active', is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [category.id]
      );

      const objectCache = new Map<string, { id: number; name: string }>();
      const ensureObject = async (objectName: string) => {
        const cached = objectCache.get(objectName);
        if (cached) return cached;
        await dbRun(
          db,
          'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [category.id, objectName]
        );
        const object = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, objectName]
        );
        if (!object) throw new Error(`Failed to ensure object ${objectName}`);
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [object.id]
        );
        objectCache.set(objectName, object);
        return object;
      };

      for (const item of YOUPIN_CS2_CATALOG) {
        const object = await ensureObject(item.objectName);
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [object.id, item.variantName]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [object.id, item.variantName]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.objectName}/${item.variantName}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );

        if (!(await migrationTableExists(db, 'source_mappings'))) continue;
        const mappingNote = `悠悠有品 ${item.marketHashName}。只接该磨损档流通款，不接 StatTrak、纪念版和贴纸唯一件。`;
        const externalMeta = JSON.stringify(buildYoupinCs2ExternalMeta(item));
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            YOUPIN_CS2_SOURCE_KEY,
            YOUPIN_CS2_SOURCE_NAME,
            item.marketHashName,
            item.marketHashName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            'enabled',
            mappingNote
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            YOUPIN_CS2_SOURCE_NAME,
            item.marketHashName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            mappingNote,
            YOUPIN_CS2_SOURCE_KEY,
            item.marketHashName
          ]
        );
      }

      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;
      const message = '每天 19:20 按启用映射抓悠悠有品在售底价和求购，只写流通款，不接贴纸唯一件。需要 YOUPIN_TOKEN。';
      const configJson = '{"task_timeout_minutes":15}';
      await dbRun(
        db,
        `INSERT OR IGNORE INTO task_center_tasks
           (task_key, name, domain, workspace, task_type, enabled, schedule_time, schedule_days, priority, config_json, last_status, last_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          YOUPIN_CS2_TASK_KEY,
          '悠悠 CS2 流通款日更',
          'price',
          'business',
          YOUPIN_CS2_TASK_KEY,
          1,
          '19:20',
          'every_day',
          37,
          configJson,
          'pending',
          message
        ]
      );
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET name = ?,
             task_type = ?,
             domain = ?,
             workspace = ?,
             enabled = 1,
             schedule_time = CASE WHEN schedule_time IS NULL OR schedule_time = '' THEN ? ELSE schedule_time END,
             schedule_days = ?,
             priority = ?,
             config_json = CASE WHEN config_json IS NULL OR config_json = '' OR config_json = '{}' THEN ? ELSE config_json END,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '悠悠 CS2 流通款日更',
          YOUPIN_CS2_TASK_KEY,
          'price',
          'business',
          '19:20',
          'every_day',
          37,
          configJson,
          message,
          YOUPIN_CS2_TASK_KEY
        ]
      );
    }
  },
  {
    id: '20261127_001_rejected_opportunity_risk_check_link',
    name: 'Link rejected opportunities to risk check records one-to-one',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'rejected_opportunities'))) return;
      await ensureMigrationColumn(db, 'rejected_opportunities', 'risk_check_record_id', 'INTEGER');
      await dbExec(
        db,
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_rejected_opportunities_risk_check_record_id
         ON rejected_opportunities(risk_check_record_id)
         WHERE risk_check_record_id IS NOT NULL AND COALESCE(is_deleted, 0) = 0`
      );
    }
  },
  {
    id: '20261207_001_upgrade_youpin_cs2_standard_catalog',
    name: 'Upgrade Youpin CS2 catalog to 20 standard hard-currency SKUs and scrub inverted bid snapshots',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      let category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [YOUPIN_CS2_CATEGORY_NAME]
      );
      if (!category) {
        await dbRun(
          db,
          'INSERT INTO categories (name, created_at, updated_at) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [YOUPIN_CS2_CATEGORY_NAME]
        );
        category = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM categories WHERE name = ?',
          [YOUPIN_CS2_CATEGORY_NAME]
        );
      }
      if (!category) throw new Error('Failed to ensure CS2饰品 category');

      await dbRun(
        db,
        "UPDATE categories SET tracking_mode = 'active', is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [category.id]
      );

      await ensureYoupinCs2CatalogItems(db, category);

      if (await migrationTableExists(db, 'source_mappings')) {
        const placeholders = YOUPIN_CS2_CATALOG_EXTERNAL_KEYS.map(() => '?').join(', ');
        await dbRun(
          db,
          `UPDATE source_mappings
           SET status = 'disabled',
               note = '已从标准通货池移除',
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ?
             AND external_key NOT IN (${placeholders})`,
          [YOUPIN_CS2_SOURCE_KEY, ...YOUPIN_CS2_CATALOG_EXTERNAL_KEYS]
        );
      }

      for (const item of YOUPIN_CS2_RETIRED_CATALOG) {
        const object = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, item.objectName]
        );
        if (!object) continue;
        if (await youpinCs2ObjectHasBusinessRefs(db, category.name, object.name, object.id)) continue;

        await dbRun(
          db,
          `UPDATE variants
           SET is_archived = 1, archived_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE object_id = ? AND name = ? AND COALESCE(is_archived, 0) = 0`,
          [object.id, item.variantName]
        );
        await dbRun(
          db,
          `UPDATE objects
           SET is_archived = 1, archived_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND COALESCE(is_archived, 0) = 0`,
          [object.id]
        );
      }

      if (!(await migrationTableExists(db, 'market_book_snapshots'))) return;
      const dirtySnapshots = await dbAll<{ id: number; flash_min_price: number }>(
        db,
        `SELECT id, flash_min_price
           FROM market_book_snapshots
          WHERE source_key = ?
            AND bid_price IS NOT NULL
            AND flash_min_price IS NOT NULL
            AND bid_price > flash_min_price`,
        [YOUPIN_CS2_SOURCE_KEY]
      );
      if (!dirtySnapshots.length) return;

      const dirtyIds = dirtySnapshots.map((row) => row.id);
      const idPlaceholders = dirtyIds.map(() => '?').join(', ');
      await dbRun(
        db,
        `UPDATE market_book_snapshots
         SET bid_price = NULL,
             bid_qty = NULL,
             display_price = flash_min_price,
             price_kind = 'flash_min',
             updated_at = CURRENT_TIMESTAMP
         WHERE id IN (${idPlaceholders})`,
        dirtyIds
      );

      if (await migrationTableExists(db, 'market_book_levels')) {
        await dbRun(
          db,
          `DELETE FROM market_book_levels
            WHERE side = 'bid'
              AND snapshot_id IN (${idPlaceholders})`,
          dirtyIds
        );
      }
    }
  },
  {
    id: '20261207_002_cleanup_youpin_cs2_orphan_bid_levels',
    name: 'Delete leftover Youpin CS2 bid levels after dirty snapshots had bid_price cleared',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'market_book_snapshots'))) return;
      if (!(await migrationTableExists(db, 'market_book_levels'))) return;
      await dbRun(
        db,
        `DELETE FROM market_book_levels
          WHERE side = 'bid'
            AND snapshot_id IN (
              SELECT id FROM market_book_snapshots
              WHERE source_key = 'youpin_cs2' AND bid_price IS NULL
            )`
      );
    }
  },
  {
    id: '20261214_001_fill_youpin_cs2_template_ids',
    name: 'Fill verified Youpin CS2 template_id values into source mapping metadata',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'source_mappings'))) return;
      for (const item of YOUPIN_CS2_CATALOG) {
        if (!item.templateId) continue;
        const existing = await dbGet<{ external_meta_json?: string | null; object_name?: string }>(
          db,
          `SELECT external_meta_json, object_name
             FROM source_mappings
            WHERE source_key = ? AND external_key = ?`,
          [YOUPIN_CS2_SOURCE_KEY, item.marketHashName]
        );
        if (!existing) continue;
        const nextMeta = buildYoupinCs2ExternalMeta(item, existing.external_meta_json);
        nextMeta.template_id = item.templateId;
        if (item.query) nextMeta.query = item.query;
        const clearBayonetError = item.objectName === '刺刀';
        await dbRun(
          db,
          `UPDATE source_mappings
           SET external_meta_json = ?,
               last_error = CASE WHEN ? = 1 THEN NULL ELSE last_error END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            JSON.stringify(nextMeta),
            clearBayonetError ? 1 : 0,
            YOUPIN_CS2_SOURCE_KEY,
            item.marketHashName
          ]
        );
      }
    }
  },
  {
    id: '20261214_002_add_qiandao_popmart_elastic_skus',
    name: 'Add 10 long-cycle high-elasticity Qiandao Pop Mart SKUs and source mappings',
    run: async (db: any) => {
      if (!(await migrationTableExists(db, 'categories'))) return;
      if (!(await migrationTableExists(db, 'objects'))) return;
      if (!(await migrationTableExists(db, 'variants'))) return;

      const categoryName = '泡泡玛特';
      const category = await dbGet<{ id: number; name: string }>(
        db,
        'SELECT id, name FROM categories WHERE name = ?',
        [categoryName]
      );
      if (!category) return;

      await dbRun(
        db,
        'UPDATE categories SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [category.id]
      );

      const labubu = await dbGet<{ id: number }>(
        db,
        'SELECT id FROM objects WHERE category_id = ? AND name = ?',
        [category.id, 'LABUBU系列']
      );
      if (labubu) {
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [labubu.id]
        );
        const placeholder = await dbGet<{ id: number; archived_at?: string | null }>(
          db,
          "SELECT id, archived_at FROM variants WHERE object_id = ? AND name = '3.0'",
          [labubu.id]
        );
        if (placeholder) {
          let mappingHit = 0;
          if (await migrationTableExists(db, 'source_mappings')) {
            const mapping = await dbGet<{ total: number }>(
              db,
              'SELECT COUNT(*) AS total FROM source_mappings WHERE variant_id = ?',
              [placeholder.id]
            );
            mappingHit = Number(mapping?.total || 0);
          }
          let priceHit = 0;
          if (await migrationTableExists(db, 'price_records')) {
            const price = await dbGet<{ total: number }>(
              db,
              `SELECT COUNT(*) AS total
                 FROM price_records
                WHERE category = ?
                  AND object_name = ?
                  AND variant = '3.0'`,
              [categoryName, 'LABUBU系列']
            );
            priceHit = Number(price?.total || 0);
          }
          if (mappingHit === 0 && priceHit === 0) {
            await dbRun(
              db,
              `UPDATE variants
               SET is_archived = 1,
                   archived_at = COALESCE(archived_at, CURRENT_TIMESTAMP),
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [placeholder.id]
            );
          }
        }
      }

      const objectNames = ['LABUBU系列', '小野系列', '星星人系列', 'DIMOO', '哭娃'];
      const items: Array<{
        objectName: string;
        variantName: string;
        spuId: string;
        externalName: string;
        query: string;
        note: string;
      }> = [
        {
          objectName: 'LABUBU系列',
          variantName: '隐藏款-栗子可可',
          spuId: '650792849352414269',
          externalName: '隐藏款-栗子可可',
          query: '隐藏款-栗子可可',
          note: '千岛 THE MONSTERS 心动马卡龙 隐藏款-栗子可可搪胶脸毛绒挂件。'
        },
        {
          objectName: 'LABUBU系列',
          variantName: '隐藏款-经典Hello Kitty',
          spuId: '972892492565379289',
          externalName: '隐藏款-经典Hello Kitty',
          query: '隐藏款-经典Hello Kitty',
          note: '千岛 THE MONSTERS 隐藏款-经典Hello Kitty。'
        },
        {
          objectName: 'LABUBU系列',
          variantName: '坐坐南瓜搪胶毛绒挂件',
          spuId: '770228491772788145',
          externalName: '坐坐南瓜搪胶毛绒挂件',
          query: '坐坐南瓜搪胶毛绒挂件',
          note: '千岛 LABUBU 坐坐南瓜搪胶毛绒挂件吊卡。'
        },
        {
          objectName: '小野系列',
          variantName: 'Snoopy',
          spuId: '849231166039970984',
          externalName: 'Snoopy',
          query: '小野 Snoopy',
          note: '千岛 Hirono小野 Snoopy 手办吊卡。'
        },
        {
          objectName: '小野系列',
          variantName: '小野兔毛绒公仔挂件',
          spuId: '980690281642872644',
          externalName: '小野兔毛绒公仔挂件',
          query: '小野兔毛绒公仔挂件',
          note: '千岛 Hirono 小野兔毛绒公仔挂件。'
        },
        {
          objectName: '星星人系列',
          variantName: '信使星搪胶毛绒吊卡',
          spuId: '1029937858422554983',
          externalName: '星星人经典系列信使星搪胶毛绒吊卡',
          query: '星星人经典系列信使星搪胶毛绒吊卡',
          note: '千岛 星星人经典系列信使星搪胶毛绒吊卡。'
        },
        {
          objectName: 'DIMOO',
          variantName: '心动特调搪胶毛绒吊卡',
          spuId: '892367665782359051',
          externalName: '心动特调搪胶毛绒吊卡',
          query: '心动特调搪胶毛绒吊卡',
          note: '千岛 DIMOO 心动特调搪胶毛绒吊卡。'
        },
        {
          objectName: 'DIMOO',
          variantName: '巴斯光年',
          spuId: '1016696267016807433',
          externalName: '巴斯光年',
          query: 'DIMOO 巴斯光年',
          note: '千岛 DIMOO 巴斯光年吊卡。'
        },
        {
          objectName: '哭娃',
          variantName: '初生白',
          spuId: '939128124711380880',
          externalName: '初生白',
          query: '哭娃 初生白',
          note: '千岛 CRYBABY 哭娃 初生白。'
        },
        {
          objectName: '哭娃',
          variantName: '毛绒公仔-粉色款',
          spuId: '887179147720302055',
          externalName: '毛绒公仔-粉色款',
          query: 'CRYBABY 毛绒公仔-粉色款',
          note: '千岛 CRYBABY 哭娃 毛绒公仔-粉色款。'
        }
      ];

      const objectCache = new Map<string, { id: number; name: string }>();
      const ensureObject = async (objectName: string) => {
        const cached = objectCache.get(objectName);
        if (cached) return cached;
        await dbRun(
          db,
          'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [category.id, objectName]
        );
        const object = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
          [category.id, objectName]
        );
        if (!object) throw new Error(`Failed to ensure object ${objectName}`);
        await dbRun(
          db,
          'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [object.id]
        );
        objectCache.set(objectName, object);
        return object;
      };

      for (const objectName of objectNames) {
        await ensureObject(objectName);
      }

      for (const item of items) {
        const object = await ensureObject(item.objectName);
        await dbRun(
          db,
          'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
          [object.id, item.variantName]
        );
        const variant = await dbGet<{ id: number; name: string }>(
          db,
          'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
          [object.id, item.variantName]
        );
        if (!variant) throw new Error(`Failed to ensure variant ${item.objectName}/${item.variantName}`);
        await dbRun(
          db,
          'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [variant.id]
        );

        if (!(await migrationTableExists(db, 'source_mappings'))) continue;
        const externalMeta = JSON.stringify({ query: item.query, spu_id: item.spuId });
        await dbRun(
          db,
          `INSERT OR IGNORE INTO source_mappings
             (source_key, source_name, external_key, external_name, external_meta_json,
              category_id, object_id, variant_id, category_name, object_name, variant_name,
              status, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'qiandao_popmart',
            '千岛泡泡玛特',
            item.spuId,
            item.externalName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            'enabled',
            item.note
          ]
        );
        await dbRun(
          db,
          `UPDATE source_mappings
           SET source_name = ?,
               external_name = ?,
               external_meta_json = ?,
               category_id = ?,
               object_id = ?,
               variant_id = ?,
               category_name = ?,
               object_name = ?,
               variant_name = ?,
               status = CASE WHEN status = 'disabled' THEN status ELSE 'enabled' END,
               note = CASE WHEN status = 'disabled' THEN note ELSE ? END,
               updated_at = CURRENT_TIMESTAMP
           WHERE source_key = ? AND external_key = ?`,
          [
            '千岛泡泡玛特',
            item.externalName,
            externalMeta,
            category.id,
            object.id,
            variant.id,
            category.name,
            object.name,
            variant.name,
            item.note,
            'qiandao_popmart',
            item.spuId
          ]
        );
      }
    }
  },
  {
    id: '20261215_001_focus_active_trading_categories_and_enable_cs2',
    name: 'Focus 6 core trading categories as active, set 19 others to observe, enable Youpin CS2 task',
    run: async (db) => {
      const observeNames = [
        '苹果手机', '游戏机', '华为', '小米', '电脑', '一加', 'iQOO', '红米',
        '荣耀', 'VIVO', 'OPPO', '影石', '佳能', '索尼', '电脑硬件', '任天堂',
        '索尼相机', '符文战场卡牌', '白酒'
      ];
      const activeNames = ['贵金属', '纪念币', '纪念钞', '泡泡玛特', '宝可梦', 'CS2饰品'];
      const observePlaceholders = observeNames.map(() => '?').join(', ');
      const activePlaceholders = activeNames.map(() => '?').join(', ');
      await dbRun(
        db,
        `UPDATE categories
         SET tracking_mode = 'observe', updated_at = CURRENT_TIMESTAMP
         WHERE name IN (${observePlaceholders})`,
        observeNames
      );
      await dbRun(
        db,
        `UPDATE categories
         SET tracking_mode = 'active', is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE name IN (${activePlaceholders})`,
        activeNames
      );
      if (await migrationTableExists(db, 'task_center_tasks')) {
        await dbRun(
          db,
          `UPDATE task_center_tasks
           SET enabled = 1, updated_at = CURRENT_TIMESTAMP
           WHERE task_key = 'youpin_cs2_price_update'`
        );
      }
    }
  },
  {
    id: '20261215_002_add_position_unlock_and_trade_fees',
    name: 'Add position batch unlock_at/buy_fee and sell_records.sell_fee',
    run: async (db) => {
      await ensureMigrationColumn(db, 'position_batches', 'unlock_at', 'TEXT');
      await ensureMigrationColumn(db, 'position_batches', 'buy_fee', 'REAL NOT NULL DEFAULT 0');
      await ensureMigrationColumn(db, 'sell_records', 'sell_fee', 'REAL NOT NULL DEFAULT 0');
    }
  },
  {
    id: '20261216_001_add_plan_position_linkage_columns',
    name: 'Add optional plan linkage columns on position_batches and sell_records',
    run: async (db) => {
      await ensureMigrationColumn(db, 'position_batches', 'source_buying_plan_id', 'INTEGER');
      await ensureMigrationColumn(db, 'position_batches', 'source_buying_batch_id', 'TEXT');
      await ensureMigrationColumn(db, 'sell_records', 'source_selling_plan_id', 'INTEGER');
      await ensureMigrationColumn(db, 'sell_records', 'source_selling_batch_id', 'TEXT');
    }
  },
  {
    id: '20261221_001_youpin_cs2_daily_timeout_and_retry',
    name: 'Youpin CS2 daily task: 45-minute timeout and 12-hour retry cooldown',
    run: async (db) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;
      const row = await dbGet<{ config_json?: string | null }>(
        db,
        'SELECT config_json FROM task_center_tasks WHERE task_key = ? LIMIT 1',
        [YOUPIN_CS2_TASK_KEY]
      );
      if (!row) return;
      let config: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(String(row.config_json || '{}'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          config = parsed as Record<string, unknown>;
        }
      } catch {
        config = {};
      }
      config.task_timeout_minutes = 45;
      config.retry_after_minutes = 720;
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET config_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [JSON.stringify(config), YOUPIN_CS2_TASK_KEY]
      );
    }
  },
  {
    id: '20261223_001_youpin_cs2_offpeak_schedule',
    name: 'Move Youpin CS2 daily collect to 09:10, off the evening peak',
    run: async (db) => {
      if (!(await migrationTableExists(db, 'task_center_tasks'))) return;
      await dbRun(
        db,
        `UPDATE task_center_tasks
         SET schedule_time = ?,
             last_message = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE task_key = ?`,
        [
          '09:10',
          '每天 09:10 按启用映射抓悠悠有品在售底价和求购。避开晚高峰；采到一条就写入一条。',
          YOUPIN_CS2_TASK_KEY
        ]
      );
    }
  },
  {
    id: '20261223_002_popmart_supply_states',
    name: 'Seed Pop Mart supply states and retire the pilot 5000 support claim',
    run: async (db) => {
      if (!(await migrationTableExists(db, 'category_profiles'))) return;
      const categoryName = '泡泡玛特';
      const category = await dbGet(db, 'SELECT id FROM categories WHERE name = ?', [categoryName]);
      if (!category) return;

      const confirmedAt = '2026-12-23';
      const seeds: Array<[string, string, string, string]> = [
        ['哭娃', '咕噜咕噜', 'always_available', '线上随便买，有真实需求。和恋夏一族同一端。停补后再重新看。'],
        ['哭娃', '恋夏一族', 'always_available', '线上随便买，有真实需求。和咕噜咕噜同一端。停补后再重新看。'],
        ['Zsiga', '向往之处', 'scarce_in_demand', '工艺复杂、有需求，官方补货不频繁，有时有人拉盘。'],
        ['Zsiga', '姜饼人', 'scarce_in_demand', '和向往之处同系列：工艺复杂、有需求，官方补货不频繁，有时有人拉盘。'],
        ['Zsiga', '危险的朋友', 'sold_out', '线上暂时没货，不等于停补。刚发，先看首发热度过后还剩多少溢价。'],
        ...['忙碌的脑袋', '保留的期待', '很困的枕头', '雨后的天空', '放大的可爱'].map((name): [string, string, string, string] => [
          'Zsiga', name, 'sold_out', 'MINI 整端线上暂时没货，不等于停补。一端里雷款便宜、热款贵属正常，按单款承接看。'
        ]),
        ['MOKOKO系列', '', 'separate_play', 'MOKOKO 被官方补货玩废，是另一种玩法，不套通用波段规则。'],
        ['福袋专属', '', 'separate_play', '价格靠千岛福袋，不套通用波段规则；先看福袋还有没有人玩、车主还在不在。']
      ];

      for (const [objectName, variantName, status, note] of seeds) {
        const existing = await dbGet(
          db,
          `SELECT id, extra_json FROM category_profiles
            WHERE category_name = ? AND COALESCE(object_name, '') = ? AND COALESCE(variant_name, '') = ?
              AND COALESCE(is_deleted, 0) = 0
            ORDER BY id LIMIT 1`,
          [categoryName, objectName, variantName]
        );
        let extra: Record<string, unknown> = {};
        try {
          const parsed = JSON.parse(existing?.extra_json || '{}');
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) extra = parsed;
        } catch {
          extra = {};
        }
        // 已经人工标过的不覆盖
        if (extra.supply_state) continue;
        extra.supply_state = { status, confirmed_at: confirmedAt, note };
        if (existing) {
          await dbRun(
            db,
            'UPDATE category_profiles SET extra_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [JSON.stringify(extra), existing.id]
          );
        } else {
          await dbRun(
            db,
            `INSERT INTO category_profiles
              (category_id, category_name, object_name, variant_name, extra_json, status, note, is_deleted)
             VALUES (?, ?, ?, ?, ?, 'active', ?, 0)`,
            [category.id, categoryName, objectName, variantName, JSON.stringify(extra), '2026-12-23 用户标注供给状态']
          );
        }
      }

      // 飞行员的 5000 支撑只在福袋正常时成立，2026-06-02 税务动真格后失效。
      await dbRun(
        db,
        `UPDATE category_profiles
            SET price_pattern = REPLACE(price_pattern, ?, ?), updated_at = CURRENT_TIMESTAMP
          WHERE category_name = ? AND COALESCE(object_name, '') = '' AND COALESCE(is_deleted, 0) = 0`,
        [
          '只要福袋还能玩，飞行员通常很难真正砸穿5000；即使短暂掉到5000以下，也容易被快速反拉。只有当福袋彻底没人玩、车主撤退、玩法结构坏掉时，飞行员的5000支撑才需要重新评估。',
          '福袋还能玩的时候飞行员很硬，很难真正砸穿5000。这条支撑已失效：2026-03-09 千岛税务第一次恐慌，2026-06-02 动真格后大批人不玩了，之后长期在5000以下，5000不能再当支撑或抄底锚。',
          categoryName
        ]
      );
      await dbRun(
        db,
        `UPDATE category_profiles
            SET decision_notes = decision_notes || ?, updated_at = CURRENT_TIMESTAMP
          WHERE category_name = ? AND COALESCE(object_name, '') = '' AND COALESCE(is_deleted, 0) = 0
            AND decision_notes LIKE '%飞行员跌破5000后能否快速反上去%'`,
        [
          '\n\n2026-12-23 更新：飞行员已持续跌破5000且没反上去，按福袋模型失效处理，现价不进场。随时能买的娃再便宜也不进；有真实需求、很久没补货、低位企稳的才分批建仓。',
          categoryName
        ]
      );
    }
  },
  {
    id: '20261223_003_popmart_messenger_star_portrait',
    name: 'Record Messenger Star channel, hype start and price base date',
    run: async (db) => {
      if (!(await migrationTableExists(db, 'category_profiles'))) return;
      const target = ['泡泡玛特', '星星人系列', '信使星搪胶毛绒吊卡'];
      const category = await dbGet(db, 'SELECT id FROM categories WHERE name = ?', [target[0]]);
      if (!category) return;
      const findProfile = () => dbGet(
        db,
        `SELECT * FROM category_profiles
          WHERE category_name = ? AND object_name = ? AND variant_name = ? AND COALESCE(is_deleted, 0) = 0
          ORDER BY id LIMIT 1`,
        target
      );
      let profile = await findProfile();
      if (!profile) {
        await dbRun(
          db,
          `INSERT INTO category_profiles
            (category_id, category_name, object_name, variant_name, extra_json, status, note, is_deleted)
           VALUES (?, ?, ?, ?, '{}', 'active', '2026-12-23 用户口述', 0)`,
          [category.id, ...target]
        );
        profile = await findProfile();
      }
      let extra: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(profile.extra_json || '{}');
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) extra = parsed;
      } catch {
        extra = {};
      }
      extra.supply_state = extra.supply_state || {
        status: 'sold_out',
        confirmed_at: '2026-12-23',
        note: '线上暂时没货。只有送到家，没有门店，渠道和 MOKOKO 一样。'
      };
      extra.price_base_from = extra.price_base_from || '2026-09-24';
      const append = (current: unknown, text: string) => (
        [String(current || '').trim(), text].filter(Boolean).join('\n\n')
      );
      await dbRun(
        db,
        `UPDATE category_profiles
            SET sales_mode = ?, price_pattern = ?, decision_notes = ?, extra_json = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?`,
        [
          append(profile.sales_mode, '只有送到家，没有门店，渠道和 MOKOKO 一样。'),
          append(profile.price_pattern, '首发货少，被爆炒到 330–400。2026-09-16 一天从 349 掉到 229，09-24 再从 228 掉到 182，之后三个月在 165–191 之间。首发高价不可重复，不能当反弹目标，位置和波段从 2026-09-24 起算。'),
          append(profile.decision_notes, '可以做，但只按 165–191 这个区间看，不拿 300 多当目标价。供给只看送到家：一恢复随便买就停手，长期不补才考虑分批。'),
          JSON.stringify(extra),
          profile.id
        ]
      );
    }
  },
  {
    id: '20261223_004_dragon_note_cost_and_spread_categories',
    name: 'Record dragon note dealer cost and mark spread-only categories',
    run: async (db) => {
      if (!(await migrationTableExists(db, 'category_profiles'))) return;
      const append = (current: unknown, text: string) => (
        [String(current || '').trim(), text].filter(Boolean).join('\n\n')
      );
      const patchCategory = async (
        categoryName: string,
        texts: Partial<Record<'supply_mode' | 'sales_mode' | 'operating_discipline' | 'data_caliber' | 'decision_notes', string>>,
        extraPatch: Record<string, unknown>
      ) => {
        const category = await dbGet(db, 'SELECT id FROM categories WHERE name = ?', [categoryName]);
        if (!category) return;
        const find = () => dbGet(
          db,
          `SELECT * FROM category_profiles
            WHERE category_name = ? AND COALESCE(object_name, '') = '' AND COALESCE(variant_name, '') = ''
              AND COALESCE(is_deleted, 0) = 0 ORDER BY id LIMIT 1`,
          [categoryName]
        );
        let profile = await find();
        if (!profile) {
          await dbRun(
            db,
            `INSERT INTO category_profiles
              (category_id, category_name, object_name, variant_name, business_style, extra_json, status, note, is_deleted)
             VALUES (?, ?, '', '', 'channel_spread', '{}', 'active', '2026-12-23 用户口述', 0)`,
            [category.id, categoryName]
          );
          profile = await find();
        }
        let extra: Record<string, unknown> = {};
        try {
          const parsed = JSON.parse(profile.extra_json || '{}');
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) extra = parsed;
        } catch {
          extra = {};
        }
        const columns = Object.keys(texts) as Array<keyof typeof texts>;
        await dbRun(
          db,
          `UPDATE category_profiles SET ${[...columns, 'extra_json'].map(column => `${column} = ?`).join(', ')},
              updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [
            ...columns.map(column => append(profile[column], String(texts[column]))),
            JSON.stringify({ ...extra, ...extraPatch }),
            profile.id
          ]
        );
      };

      await patchCategory('纪念钞', {
        supply_mode: '2026-12-23 补充：龙钞货源集中，发行量锁死，不会像泡泡玛特那样被官方补货砸盘。',
        decision_notes: '2026-12-23 币商成本：散张约 40–50（用户了解到的口径）。跌进成本区可以分批；还在下跌时只先进一小批，企稳再加。标10 折成单张再比。'
      }, { dealer_cost: { low: 40, high: 50, unit: '散张', confirmed_at: '2026-12-23' } });

      const spreadCaliber = '2026-12-23：系统里记的是回收价/档口报价，是出货价。曲线走低不等于便宜，不按波段判断。';
      await patchCategory('白酒', {
        sales_mode: '搬砖货，撸货品类：赚电商促销和出货价之间的差价，不看波段。',
        data_caliber: spreadCaliber
      }, {});
      for (const categoryName of ['苹果手机', '游戏机']) {
        await patchCategory(categoryName, {
          data_caliber: spreadCaliber,
          decision_notes: '2026-12-23：撸货品类，看差价。电商到手价很低时可以做一下，但动手前先核实档口成交价，确认好不好出。'
        }, {});
      }
      for (const categoryName of ['OPPO', 'VIVO']) {
        await patchCategory(categoryName, {}, {
          trade_block: { since: '2026-09-30', reason: '未激活机卖出后可能被空中激活，档口会找上门退钱，政策清楚前不做。' }
        });
      }
    }
  },
  {
    id: '20261223_005_silver_dragon_entry_plan',
    name: 'Record 2025 silver dragon leader entry plan',
    run: async (db) => {
      if (!(await migrationTableExists(db, 'category_profiles'))) return;
      const target = ['纪念币', '龙银币', '2025年信泰评级'];
      const category = await dbGet(db, 'SELECT id FROM categories WHERE name = ?', [target[0]]);
      if (!category) return;
      const existing = await dbGet(
        db,
        `SELECT id FROM category_profiles
          WHERE category_name = ? AND object_name = ? AND variant_name = ? AND COALESCE(is_deleted, 0) = 0`,
        target
      );
      if (existing) return;
      await dbRun(
        db,
        `INSERT INTO category_profiles
          (category_id, category_name, object_name, variant_name, business_style, price_pattern, decision_notes, extra_json, status, note, is_deleted)
         VALUES (?, ?, ?, ?, 'dip_buy', ?, ?, ?, 'active', '2026-12-23 用户确认', 0)`,
        [
          category.id,
          ...target,
          '25 年是龙头，比白银硬：2026-01-29 到 12-22 白银从 30 跌到 8.5，25 龙银从 1100 跌到 750；7 月初到 8 月底白银涨 9%，它涨 27%。26 龙银不硬，跌幅和白银差不多。',
          '2026-12-23 用户确认：700 附近进第一小批，银价企稳再加；跌破 700 收不回来就停手，说明龙头溢价松了。26 龙银只跟银价看，银价没企稳不碰。溢价率暂时不做。',
          JSON.stringify({ entry_plan: { first_batch: 700, confirmed_at: '2026-12-23' } })
        ]
      );
    }
  },
  {
    id: '20261226_001_price_records_category_date_index',
    name: 'Add price_records category-date index',
    run: async (db) => {
      await dbExec(db, `
        CREATE INDEX IF NOT EXISTS idx_price_records_category_date
          ON price_records(category, date, id);
      `);
    }
  }
];

function buildYoupinCs2ExternalMeta(
  item: YoupinCs2CatalogItem,
  existingJson?: string | null
): Record<string, unknown> {
  let existing: Record<string, unknown> = {};
  if (existingJson) {
    try {
      const parsed = JSON.parse(existingJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        existing = parsed as Record<string, unknown>;
      }
    } catch {
      existing = {};
    }
  }
  const next: Record<string, unknown> = {
    ...existing,
    game_id: 730,
    kind: item.kind,
    market_hash_name: item.marketHashName,
    query: item.query || item.marketHashName
  };
  if (item.templateId) {
    next.template_id = item.templateId;
  }
  return next;
}

async function ensureYoupinCs2CatalogItems(
  db: any,
  category: { id: number; name: string }
): Promise<void> {
  const objectCache = new Map<string, { id: number; name: string }>();
  const ensureObject = async (objectName: string) => {
    const cached = objectCache.get(objectName);
    if (cached) return cached;
    await dbRun(
      db,
      'INSERT OR IGNORE INTO objects (category_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
      [category.id, objectName]
    );
    const object = await dbGet<{ id: number; name: string }>(
      db,
      'SELECT id, name FROM objects WHERE category_id = ? AND name = ?',
      [category.id, objectName]
    );
    if (!object) throw new Error(`Failed to ensure object ${objectName}`);
    await dbRun(
      db,
      'UPDATE objects SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [object.id]
    );
    objectCache.set(objectName, object);
    return object;
  };

  for (const item of YOUPIN_CS2_CATALOG) {
    const object = await ensureObject(item.objectName);
    await dbRun(
      db,
      'INSERT OR IGNORE INTO variants (object_id, name, created_at, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
      [object.id, item.variantName]
    );
    const variant = await dbGet<{ id: number; name: string }>(
      db,
      'SELECT id, name FROM variants WHERE object_id = ? AND name = ?',
      [object.id, item.variantName]
    );
    if (!variant) throw new Error(`Failed to ensure variant ${item.objectName}/${item.variantName}`);
    await dbRun(
      db,
      'UPDATE variants SET is_archived = 0, archived_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [variant.id]
    );

    if (!(await migrationTableExists(db, 'source_mappings'))) continue;
    const mappingNote = `悠悠有品 ${item.marketHashName}。只接该磨损档流通款，不接 StatTrak、纪念版和贴纸唯一件。`;
    const existing = await dbGet<{ external_meta_json?: string | null }>(
      db,
      'SELECT external_meta_json FROM source_mappings WHERE source_key = ? AND external_key = ?',
      [YOUPIN_CS2_SOURCE_KEY, item.marketHashName]
    );
    const externalMeta = JSON.stringify(buildYoupinCs2ExternalMeta(item, existing?.external_meta_json));
    await dbRun(
      db,
      `INSERT OR IGNORE INTO source_mappings
         (source_key, source_name, external_key, external_name, external_meta_json,
          category_id, object_id, variant_id, category_name, object_name, variant_name,
          status, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        YOUPIN_CS2_SOURCE_KEY,
        YOUPIN_CS2_SOURCE_NAME,
        item.marketHashName,
        item.marketHashName,
        externalMeta,
        category.id,
        object.id,
        variant.id,
        category.name,
        object.name,
        variant.name,
        'enabled',
        mappingNote
      ]
    );
    await dbRun(
      db,
      `UPDATE source_mappings
       SET source_name = ?,
           external_name = ?,
           external_meta_json = ?,
           category_id = ?,
           object_id = ?,
           variant_id = ?,
           category_name = ?,
           object_name = ?,
           variant_name = ?,
           status = 'enabled',
           last_error = NULL,
           note = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE source_key = ? AND external_key = ?`,
      [
        YOUPIN_CS2_SOURCE_NAME,
        item.marketHashName,
        externalMeta,
        category.id,
        object.id,
        variant.id,
        category.name,
        object.name,
        variant.name,
        mappingNote,
        YOUPIN_CS2_SOURCE_KEY,
        item.marketHashName
      ]
    );
  }
}

async function youpinCs2ObjectHasBusinessRefs(
  db: any,
  categoryName: string,
  objectName: string,
  objectId: number
): Promise<boolean> {
  const checks = [
    { table: 'positions', categoryColumn: 'category_name', objectColumn: 'object_name' },
    { table: 'ended_positions', categoryColumn: 'category_name', objectColumn: 'object_name' },
    { table: 'buying_plans', categoryColumn: 'category_name', objectColumn: 'object_name' },
    { table: 'selling_plans', categoryColumn: 'category_name', objectColumn: 'object_name' },
    { table: 'annual_plan_items', categoryColumn: 'category', objectColumn: 'object_name' }
  ];
  for (const check of checks) {
    if (!(await migrationTableExists(db, check.table))) continue;
    const row = await dbGet<{ hit: number }>(
      db,
      `SELECT 1 AS hit FROM ${check.table} WHERE ${check.categoryColumn} = ? AND ${check.objectColumn} = ? LIMIT 1`,
      [categoryName, objectName]
    );
    if (row) return true;
  }
  if (await migrationTableExists(db, 'watchlist_items')) {
    const watched = await dbGet<{ hit: number }>(
      db,
      'SELECT 1 AS hit FROM watchlist_items WHERE object_id = ? LIMIT 1',
      [objectId]
    );
    if (watched) return true;
  }
  return false;
}

function dbRun(db: any, sql: string, params: any[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    db.run(sql, params, (error: any) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function dbGet<T = any>(db: any, sql: string, params: any[] = []): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error: any, row: T) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(row);
    });
  });
}

function dbAll<T = any>(db: any, sql: string, params: any[] = []): Promise<T[]> {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error: any, rows: T[]) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(rows || []);
    });
  });
}

function dbExec(db: any, sql: string): Promise<void> {
  return new Promise((resolve, reject) => {
    db.exec(sql, (error: any) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function dbClose(db: any): Promise<void> {
  return new Promise((resolve, reject) => {
    db.close((error: any) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

const quoteMigrationIdentifier = (value: string) => `"${value.replace(/"/g, '""')}"`;

async function migrationTableExists(db: any, tableName: string): Promise<boolean> {
  const table = await dbGet<any>(
    db,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    [tableName]
  );
  return Boolean(table);
}

async function ensureMigrationColumn(db: any, tableName: string, column: string, definition: string): Promise<void> {
  if (!(await migrationTableExists(db, tableName))) return;
  const columns = await dbAll<any>(db, `PRAGMA table_info(${quoteMigrationIdentifier(tableName)})`);
  const exists = columns.some((item: any) => String(item.name) === column);
  if (!exists) {
    await dbExec(db, `ALTER TABLE ${quoteMigrationIdentifier(tableName)} ADD COLUMN ${quoteMigrationIdentifier(column)} ${definition}`);
  }
}

export const getMigrationManifest = () => migrations.map(({ id, name }) => ({ id, name }));

export const getExpectedMigrationIds = () => migrations.map(migration => migration.id);

// 执行迁移
export async function runMigrations(dbPath: string): Promise<void> {
  const sqlite3 = require('sqlite3').verbose();
  const db = await new Promise<any>((resolve, reject) => {
    let instance: any;
    instance = new sqlite3.Database(dbPath, (error: any) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(instance);
    });
  });

  try {
    await dbRun(
      db,
      `CREATE TABLE IF NOT EXISTS migrations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        executed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`
    );

    for (const migration of migrations) {
      const row = await dbGet(db, 'SELECT id FROM migrations WHERE id = ?', [migration.id]);
      if (row) {
        continue;
      }

      let transactionStarted = false;
      try {
        await dbExec(db, 'BEGIN IMMEDIATE TRANSACTION');
        transactionStarted = true;

        if (migration.run) {
          await migration.run(db);
        } else if (migration.sql) {
          await dbExec(db, migration.sql);
        }

        await dbRun(db, 'INSERT INTO migrations (id, name) VALUES (?, ?)', [migration.id, migration.name]);
        await dbExec(db, 'COMMIT');
        transactionStarted = false;
      } catch (error) {
        if (transactionStarted) {
          await dbExec(db, 'ROLLBACK').catch(() => undefined);
        }
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`Migration ${migration.id} (${migration.name}) failed: ${detail}`);
      }
    }
  } finally {
    await dbClose(db);
  }
}
