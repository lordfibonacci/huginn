# Migrations

SQL migrations for the `hg_` tables on Supabase project `czdjxtsjgughimlazdmu` (shared, touch only `hg_` objects).

- Applied with the Supabase MCP tool `apply_migration`. The migration name is the file name without `.sql` (for example `0001_hg_schema`).
- Never run `supabase db push`.
- Files are numbered and applied in order. Do not edit a file after it has been applied, add a new one.
- Any DROP or DELETE is done by hand by Heimir, never by a migration run from an agent.
- 0002_hg_rls_hardening was applied by Heimir in the SQL editor because the connector declined it (DROP statements), so it is not recorded in supabase_migrations.schema_migrations.
- 0016_hg_tags_keywords was applied by Heimir in the SQL editor on 2026-11-04 because the connector declined it, so it is not recorded in supabase_migrations.schema_migrations either.

The folder `supabase/manual/` holds scripts Heimir runs himself in the SQL editor (cleanups with DELETE or data rewrites). They are not migrations and are never applied by an agent.

## Files

- 0001_hg_schema: the hg_ tables, RLS through hg_is_participant, helpers and the realtime publication.
- 0002_hg_rls_hardening: composite parent foreign keys, participant trust, own read marks, project policies and function grants.
- 0003_hg_triggers_storage: updated_at, closed_at, author stamps, the hg_events log, the ball move on answers and the hg-files bucket.
- 0004_hg_trigger_fixes: trigger corrections (no reopen on answer, unforgeable stamps, drag is not a change).
- 0005_hg_add_participant: security definer RPC that adds a participant by email.
- 0006_hg_reads_clock_and_guards: read_at stamped with the server clock, and short name checks plus a race safe duplicate message in hg_add_participant.
- 0007_hg_analyse: analysed_at and the analysis lock on hg_items, the lock and event RPCs for hg-analyse, and the pg_net enqueue triggers (URL and secret from Vault).
- 0008_hg_plan_moves_item: a plan entering building or done moves its item (building, ready, waiting on the oldest open action or question, or done).
- 0009_hg_plan_done_clears_next: a plan entering done also clears next_step and next_prompt of the item whenever it moves the item.
- 0010_hg_unread: created_by on hg_actions, hg_unread (the viewer's unread events per item and kind) and hg_mark_all_read.
- 0010b_hg_unread_open_only: hg_unread returns groups for open items only.
- 0011_hg_views: hg_views (name, filter json, position) and hg_view_positions (card positions per view), participant RLS, realtime.
- 0011b_hg_views_project_keys: composite (id, project_id) keys so a view position's view and item are in its own project.
- 0012_hg_action_edits: updated_at, updated_by, cancelled and cancel_reason on hg_actions, edit stamps, action.updated and action.cancelled events.
- 0013_hg_view_pack_positions: hg_view_pack_positions (pack column positions per view, composite project keys), participant RLS, realtime.
- 0014_hg_file_replace: updated_at and updated_by on hg_files, stamped and logged as file.updated when storage_path changes, file_id in both file events, hg_unread counts one file once, unique (item_id, repo_path) where repo_path is not null. Heimir runs the duplicate cleanup from the spec before it is applied.
- 0015_hg_file_note: hg_files.note (at most 200 characters, enforced by normalizeNote in the web and CLI, not in the database); no trigger, function or policy change.
- 0016_hg_tags_keywords: hg_tags (fixed tag list per project, seeded with the 36 metta tags), hg_items.keywords (ignored by the touch trigger), hg.silent when clauses on the item stamp, touch and event triggers, and the RPCs hg_tag_rename, hg_tag_merge and hg_tag_delete.
- 0016b_hg_tags_check: trigger that canonicalises item tags against hg_tags and refuses a tag off the list (22023). Applied through MCP on 2026-11-04, after the manual tag cleanup and after hg-analyse version 12.
- 0017_hg_zones: hg_zones (boxes on the board: title, colour, note, position and size) and hg_view_zone_positions (box positions per view, composite project keys), participant RLS, created_by stamp, realtime.
- 0018_hg_snooze_answers: title, advice, kind, answer, answer_text, snoozed_until, snooze_reason, handled_at and handled_by on hg_actions; snoozed_until and snooze_reason on hg_items (silent, like keywords); answer_moves_item on hg_projects (true for metta); the triggers hg_actions_zfields_trg, hg_actions_answered_trg, hg_items_snooze_trg and the three wake triggers; hg_log_event logs snooze, wake and the answer; hg_unread skips snooze and wake.
- 0019_hg_action_threads: action_id, asks and reply_to on hg_comments (a message in an action, a question to the service user, the question a reply answers), reopened_at on hg_actions, unique (id, project_id) on hg_actions; the trigger hg_comments_thread_trg puts a message on its action's card and freezes the three columns; hg_actions_fields stamps reopened_at; hg_log_event puts action_id and asks in comment.added.
- 0019b_hg_thread_fixes: hg_comments_thread keeps a null reply_to when the question it named was deleted (the on delete set null of hg_comments_reply_to_fkey), keeps item_id and module_id of a message in an action, and is no longer executable by public, anon or authenticated; hg_actions_fields clears a reopened_at supplied on insert.
- 0020_hg_item_waits_for: waits_for on hg_items (who outside Huginn a snoozed card waits on, at most 80 characters, silent like the snooze); hg_items_snooze clears it with the reason, hg_touch_updated_at ignores it, hg_log_event puts it in item.snoozed.
- 0021_hg_action_owner_moved: the trigger hg_actions_owner_moved_trg. When the owner of an open action changes and its card waits on the old owner, who has no other open action and no unanswered question on it, the card waits on the new owner. A card snoozed by its own day and a project without answer_moves_item are left alone.
- 0022_hg_chat_pictures: comment_id on hg_files (a picture in a chat message: composite foreign key to hg_comments, cascade on delete, indexed, never with a repo_path) and unique (id, project_id) on hg_comments; the trigger hg_files_comment_trg keeps a picture on the card of its message and freezes comment_id; hg_log_event logs no file event for a picture.
- 0023_hg_plan_prompt_needs: prompt (the build prompt of the plan), needs (ids of plans of the same card that must be done first) and hold (the reason a plan must not start yet) on hg_plans; no trigger, function or policy change, a write to any of the three logs no event.
