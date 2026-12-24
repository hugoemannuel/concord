DROP TABLE IF EXISTS bot_rule_counters;
DROP TABLE IF EXISTS bot_rules;
DELETE FROM bot_commands WHERE source = 'rules';
