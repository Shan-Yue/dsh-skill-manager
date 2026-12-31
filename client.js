// Skill manager client bundle: registered lazily through the DSH module loader.
window.__ModuleLoader__.load({
  id: '@local/dsh-skill-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React
    const API = '/api/skill-manager'
    const PREF_WORKSPACE = 'dsh.skill-manager.workspace'
    const MAX_IMPORT_ARCHIVE_BYTES = 24 * 1024 * 1024

    const COPY = {
      en: {
        nav: 'Skills', title: 'Skills', search_skills: 'Search skills',
        subtitle: 'Manage reusable skill instructions and who can invoke them.',
        scope_global: 'Global', scope_workspace: 'Workspace',
        workspace: 'Workspace', workspace_context: 'Workspace context',
        workspace_none: 'No local workspace', new_skill: 'New skill',
        path_global: 'Global skill directory', path_workspace: 'Workspace skill directory',
        not_created: 'Will be created on first save',
        loading: 'Loading skills…', retry: 'Retry',
        empty_title: 'No skills here yet',
        empty_body: 'Create a skill to give agents reusable instructions for this scope.',
        no_workspace_title: 'No local workspace to manage',
        no_workspace_body: 'Add a local workspace first, or switch to Global skills.',
        select_skill: 'Select a skill to view and edit its instructions.',
        other_title: 'Other sources', other_hint: 'Read-only skills discovered outside the managed directory.',
        other_unavailable: 'The effective skill catalog is unavailable right now.',
        other_empty: 'No other skill sources are visible.', invalid: 'Invalid', read_only: 'Read-only',
        hidden: 'Hidden from both catalogs', not_effective: 'Not effective in this context',
        shadowed: 'Shadowed by', overrides_global: 'Overrides the global skill',
        shadowed_workspace: 'Shadowed in the selected workspace',
        source_global: 'Global', source_workspace: 'Workspace', source_agents: 'Agent directories',
        source_bundled: 'Bundled', source_runtime: 'Runtime', source_custom: 'Custom directory', source_other: 'Other',
        model_access: 'Allow model invocation', model_access_hint: 'Expose this skill to the model-facing skill catalog and tool.',
        user_access: 'Allow user invocation', user_access_hint: 'Expose this skill to user-facing skill lists.',
        switch_on: 'Enabled', switch_off: 'Disabled',
        description: 'Summary', description_ph: 'What does this skill do?',
        when: 'When-to-use hint (whenToUse)', when_ph: 'Optional trigger examples, such as when the user asks for a pull-request review.',
        instructions: 'Instructions', instructions_ph: 'Write the Markdown instructions for this skill.',
        summary_runtime_hint: 'The model sees this summary in its skill catalog and uses it to decide whether to load the skill.',
        instructions_runtime_hint: 'After the skill is loaded, the model receives and follows this full Markdown body.',
        advanced_metadata: 'Advanced metadata (not used for model routing)',
        when_runtime_hint: 'Stored as whenToUse for compatibility and manager search. The current DSH model catalog does not include this field; put important trigger conditions in the summary.',
        source_file: 'Source file', source_file_error: 'Fix the frontmatter in the source file before saving.',
        save: 'Save', saving: 'Saving…', saved: 'Saved', unsaved: 'Unsaved changes',
        delete: 'Delete skill', delete_title: 'Delete this skill?',
        delete_warning: 'This removes the skill from disk and cannot be undone.',
        delete_resources: 'Additional files removed with it:', delete_path: 'Location',
        delete_directory_note: 'The whole skill directory will be removed.', delete_confirm: 'Delete permanently',
        cancel: 'Cancel', close: 'Close', back: 'Back to list',
        discard_title: 'Discard unsaved changes?', discard_body: 'Your edits have not been saved.',
        discard_confirm: 'Discard changes', create_title: 'New skill', create_scope: 'Save to',
        create_name: 'Name', create_name_hint: 'Lowercase letters, digits, and single hyphens, up to 80 characters.',
        create_desc_hint: 'Required. Summarize what this skill does and produces.',
        create_when: 'When to use', create_body: 'Instructions',
        create_body_ph: 'Optional. Steps and constraints the model follows after loading the skill. Leave blank for a short template.',
        create_submit: 'Create skill', creating: 'Creating…', created: 'Skill created',
        format_bundle: 'Directory package', format_flat: 'Flat Markdown', no_editor: 'This file is read-only here.',
        read_only_hint: 'This skill is read-only. Symbolic links and files over 1 MiB are not edited or removed here.',
        context_hint: 'The workspace only supplies shadowing context for Global skills.',
        extra_files: 'Resource files', modified: 'Modified', reload: 'Reload from disk', deleted: 'Skill deleted',
        resource_count: 'Resource files', request_failed: 'Could not complete the request.',
        import_skill: 'Import', rename: 'Rename', export_zip: 'Export ZIP', exporting: 'Exporting…',
        exported: 'Skill package exported', tab_skill: 'Skill instructions', tab_resources: 'Resource files',
        editor_tabs: 'Skill editor sections',
        rename_title: 'Rename skill', rename_name: 'New name',
        rename_hint: 'The skill folder or file is renamed and the name in SKILL.md is updated. Resource files stay with the skill.',
        rename_submit: 'Rename skill', renaming: 'Renaming…', renamed: 'Skill renamed',
        action_needs_save: 'Save or discard the current changes before using this action.',
        import_title: 'Import skill package', import_file: 'ZIP skill package',
        import_file_hint: 'Choose one exported skill. A directory package or a single Markdown skill is supported.',
        import_name: 'Import as', import_name_ph: 'Use the name in the package',
        import_name_hint: 'Leave blank to keep the package name. Enter another name if this library already has it.',
        import_submit: 'Import skill', importing: 'Importing…', imported: 'Skill imported',
        import_no_file: 'Choose a ZIP skill package first.',
        dialog_basic: 'Basic info', dialog_content: 'Instructions',
        dialog_target: 'Destination', dialog_package: 'Skill package',
        resource_new: 'New file', resource_new_title: 'New resource file', resource_created: 'Resource file created',
        resource_empty_title: 'No resource files', resource_empty_body: 'Add scripts, references, or templates that ship with this skill.',
        resource_path: 'File path', resource_path_ph: 'references/checklist.md',
        resource_path_hint: 'Relative to this skill folder. Use forward slashes.',
        resource_content: 'Initial content', resource_content_ph: 'Optional starting content for a text file.',
        resource_create: 'Create file', resource_creating: 'Creating…',
        resource_loading: 'Loading file…', resource_save: 'Save file', resource_saving: 'Saving file…',
        resource_saved: 'Resource file saved', resource_delete: 'Delete file', resource_delete_title: 'Delete this resource file?',
        resource_delete_warning: 'This removes the file from the skill folder. It cannot be undone.',
        resource_delete_note: 'Only this file is removed. The skill and its other resources remain.',
        resource_deleted: 'Resource file deleted', resource_readonly: 'This skill is read-only, so its resource files can only be viewed in this editor.',
        resource_binary: 'This binary file cannot be edited as text here. You can delete it, or keep it through export and import.',
        resource_too_large: 'This file is larger than the 256 KiB text-editing limit. You can delete it, or keep it through export and import.',
        resource_partial: 'This list is partial because the package is very large.',
        resource_dirty: 'This file has unsaved changes.',
        err_conflict: 'The file changed outside this manager. Reload it before saving.',
        err_already_exists: 'A skill with this name already exists in that directory.',
        err_invalid_name: 'Use lowercase letters, digits, and single hyphens for the name.',
        err_missing_name: 'Enter a name.', err_invalid_description: 'Enter a summary of at most 4000 characters.',
        err_invalid_when_to_use: 'The “When to use” text is too long or invalid.',
        err_invalid_model_invocable: 'The model invocation setting is invalid.',
        err_invalid_user_invocable: 'The user invocation setting is invalid.',
        err_invalid_scope: 'Choose Global or Workspace.', err_workspace_required: 'Choose a workspace.',
        err_workspace_not_found: 'That workspace no longer exists.',
        err_workspace_unavailable: 'That workspace directory is not available.',
        err_invalid_skill_id: 'This skill reference is invalid.', err_not_found: 'The skill file no longer exists.',
        err_read_only_symlink: 'Symbolic links are read-only in the skill manager.',
        err_permission_denied: 'DSH does not have permission to change this file.',
        err_file_too_large: 'The file is larger than the 1 MiB editing limit.',
        err_name_change_forbidden: 'Use Rename to change a skill name.',
        err_invalid_skill: 'Fix the frontmatter in the source file before using the structured editor.',
        err_body_too_large: 'The request is too large.', err_local_owner_only: 'Only the local DSH owner can manage skills.',
        err_network: 'Could not reach the DSH Host.', err_generic: 'The operation failed.',
        err_yaml_invalid: 'The frontmatter is not valid YAML.',
        err_missing_frontmatter: 'The file must start with a YAML frontmatter block.',
        err_unclosed_frontmatter: 'The frontmatter block is missing its closing --- line.',
        err_frontmatter_not_map: 'The frontmatter must be a mapping of fields.',
        err_invalid_file: 'The file content is invalid.', err_unreadable_skill: 'The skill file could not be read.',
        err_file_in_use: 'A file in the skill directory is open in another program.',
        err_target_changed: 'The skill directory changed outside this manager.',
        err_bundle_too_large: 'The skill directory is too large to delete safely here.',
        err_invalid_body: 'The instructions are too large or invalid.',
        err_invalid_content: 'The source file content is invalid.',
        err_method_not_allowed: 'This action is not supported.', err_json_required: 'The request format is invalid.',
        err_invalid_json: 'The request format is invalid.', err_unknown_action: 'This action is not supported.',
        err_bad_request: 'The request is invalid.',
        err_resource_not_found: 'The resource file no longer exists.',
        err_invalid_resource_path: 'Use a safe file path relative to the skill folder.',
        err_resource_protected: 'SKILL.md is edited in the skill instructions tab.',
        err_resources_unsupported: 'Only directory packages can contain resource files.',
        err_resource_too_large: 'A resource file can be edited here only up to 256 KiB.',
        err_resource_parent_not_directory: 'A parent of this path is not a folder.',
        err_invalid_version: 'The file version is missing. Reload the file and try again.',
        err_invalid_archive: 'This is not a valid ZIP skill package.',
        err_invalid_archive_path: 'The archive contains an unsafe or unsupported file path.',
        err_duplicate_archive_path: 'The archive contains duplicate or conflicting file paths.',
        err_ambiguous_archive: 'Import one skill per archive. This archive contains multiple skills or unrelated top-level files.',
        err_missing_skill: 'The archive contains no SKILL.md directory package or single Markdown skill.',
        err_archive_too_large: 'The skill package exceeds the import/export size limit.',
        err_archive_too_many_files: 'The skill package contains too many files; at most 1000 resources are supported.',
        err_archive_failed: 'The skill package could not be created.',
        err_export_failed: 'The skill package could not be saved to the Downloads folder.',
        err_rename_failed: 'The skill could not be moved to its new name.',
        err_rename_rollback_failed: 'The rename failed and the original files could not be fully restored. Reload the skill list before continuing.',
      },
      zh: {
        nav: '技能', title: '技能', search_skills: '搜索技能',
        subtitle: '管理可复用的技能说明，以及谁可以调用它们。',
        scope_global: '全局', scope_workspace: '工作区',
        workspace: '工作区', workspace_context: '工作区上下文',
        workspace_none: '没有本地工作区', new_skill: '新建技能',
        path_global: '全局技能目录', path_workspace: '工作区技能目录',
        not_created: '首次保存时创建',
        loading: '正在读取技能…', retry: '重试',
        empty_title: '这里还没有技能',
        empty_body: '新建一个技能，为这个作用域里的智能体提供可复用的工作说明。',
        no_workspace_title: '没有可管理的本地工作区',
        no_workspace_body: '请先添加本地工作区，或切换到全局技能。',
        select_skill: '选择一个技能，查看并编辑它的说明。',
        other_title: '其他来源', other_hint: '由 DSH 发现、但不在当前管理目录中的只读技能。',
        other_unavailable: '暂时无法读取实际生效的技能目录。',
        other_empty: '当前没有其他来源的技能。', invalid: '无效', read_only: '只读',
        hidden: '已从两个目录隐藏', not_effective: '在当前上下文中未生效',
        shadowed: '被覆盖：', overrides_global: '覆盖全局技能',
        shadowed_workspace: '在所选工作区中被覆盖',
        source_global: '全局', source_workspace: '工作区', source_agents: '智能体目录',
        source_bundled: '随包提供', source_runtime: '运行时', source_custom: '自定义目录', source_other: '其他',
        model_access: '允许模型调用', model_access_hint: '出现在面向模型的技能目录和工具中。',
        user_access: '允许用户调用', user_access_hint: '出现在面向用户的技能列表中。',
        switch_on: '启用中', switch_off: '已停用',
        description: '简介', description_ph: '这个技能用来做什么？',
        when: '选用提示（whenToUse）', when_ph: '可选的触发示例，例如：用户要求审查 PR 或检查代码差异时。',
        instructions: '说明正文', instructions_ph: '填写这个技能的 Markdown 工作说明。',
        summary_runtime_hint: '模型会在技能目录中看到这段简介，并据此判断是否加载这个技能。',
        instructions_runtime_hint: '技能加载后，模型会收到并遵循这里的完整 Markdown 正文。',
        advanced_metadata: '高级元数据（当前不参与模型路由）',
        when_runtime_hint: '保存为 frontmatter 的 whenToUse，供兼容读取和本插件搜索。当前 DSH 的模型技能目录不包含此字段；重要的触发条件请写进简介。',
        source_file: '源文件', source_file_error: '请先在源文件中修正 frontmatter，再保存。',
        save: '保存', saving: '正在保存…', saved: '已保存', unsaved: '有未保存的修改',
        delete: '删除技能', delete_title: '删除这个技能？',
        delete_warning: '这会从磁盘移除该技能，且无法撤销。',
        delete_resources: '会一并移除的额外文件：', delete_path: '位置',
        delete_directory_note: '将移除整个技能目录。', delete_confirm: '永久删除',
        cancel: '取消', close: '关闭', back: '返回列表',
        discard_title: '放弃未保存的修改？', discard_body: '你的修改还没有保存。',
        discard_confirm: '放弃修改', create_title: '新建技能', create_scope: '保存到',
        create_name: '名称', create_name_hint: '仅限小写字母、数字和单个连字符，最多 80 个字符。',
        create_desc_hint: '必填。用一两句话概括这个技能做什么、产出什么。',
        create_when: '何时使用', create_body: '说明正文',
        create_body_ph: '可选。填写技能被选中后模型要遵循的步骤和约束；留空会生成简短模板。',
        create_submit: '创建技能', creating: '正在创建…', created: '技能已创建',
        format_bundle: '目录包', format_flat: '平铺 Markdown', no_editor: '这个文件在当前页面中为只读。',
        read_only_hint: '这个技能为只读。符号链接和超过 1 MiB 的文件不会在这里编辑或删除。',
        context_hint: '在全局页中，工作区仅用于判断覆盖关系。',
        extra_files: '资源文件', modified: '已修改', reload: '从磁盘重新加载', deleted: '技能已删除',
        resource_count: '资源文件', request_failed: '无法完成请求。',
        import_skill: '导入', rename: '重命名', export_zip: '导出 ZIP', exporting: '正在导出…',
        exported: '技能包已导出', tab_skill: '技能说明', tab_resources: '资源文件',
        editor_tabs: '技能编辑区域',
        rename_title: '重命名技能', rename_name: '新名称',
        rename_hint: '会同时重命名技能目录或文件，并更新 SKILL.md 中的名称。资源文件会随技能保留。',
        rename_submit: '重命名技能', renaming: '正在重命名…', renamed: '技能已重命名',
        action_needs_save: '请先保存或放弃当前修改，再使用这个操作。',
        import_title: '导入技能包', import_file: 'ZIP 技能包',
        import_file_hint: '选择一个导出的技能包，支持目录包或单个 Markdown 技能。',
        import_name: '导入为', import_name_ph: '使用包内名称',
        import_name_hint: '留空则使用包内名称。若当前目录中已有同名技能，请填写一个新名称。',
        import_submit: '导入技能', importing: '正在导入…', imported: '技能已导入',
        import_no_file: '请先选择 ZIP 技能包。',
        dialog_basic: '基本信息', dialog_content: '说明内容',
        dialog_target: '保存位置', dialog_package: '技能包',
        resource_new: '新建文件', resource_new_title: '新建资源文件', resource_created: '资源文件已创建',
        resource_empty_title: '还没有资源文件', resource_empty_body: '添加随技能提供的脚本、参考资料或模板。',
        resource_path: '文件路径', resource_path_ph: 'references/checklist.md',
        resource_path_hint: '相对于当前技能目录，请使用正斜杠。',
        resource_content: '初始内容', resource_content_ph: '可选。留空会创建一个空文本文件。',
        resource_create: '创建文件', resource_creating: '正在创建…',
        resource_loading: '正在读取文件…', resource_save: '保存文件', resource_saving: '正在保存文件…',
        resource_saved: '资源文件已保存', resource_delete: '删除文件', resource_delete_title: '删除这个资源文件？',
        resource_delete_warning: '这会从技能目录中移除该文件，且无法撤销。',
        resource_delete_note: '只会删除这个文件，技能和其他资源文件保持不变。',
        resource_deleted: '资源文件已删除', resource_readonly: '这个技能为只读，资源文件在此编辑器中只能查看。',
        resource_binary: '这个二进制文件不能在这里作为文本编辑，可删除，或通过导出和导入保留。',
        resource_too_large: '这个文件超过 256 KiB 的文本编辑上限，可删除，或通过导出和导入保留。',
        resource_partial: '技能包较大，这里只显示了部分资源文件。',
        resource_dirty: '这个文件有未保存的修改。',
        err_conflict: '文件已在外部被修改。请先重新加载再保存。',
        err_already_exists: '该目录中已经存在同名技能。',
        err_invalid_name: '名称只能包含小写字母、数字和单个连字符。',
        err_missing_name: '请输入名称。', err_invalid_description: '请输入不超过 4000 个字符的简介。',
        err_invalid_when_to_use: '“何时使用”的内容无效或过长。',
        err_invalid_model_invocable: '模型调用设置无效。',
        err_invalid_user_invocable: '用户调用设置无效。',
        err_invalid_scope: '请选择全局或工作区。', err_workspace_required: '请选择工作区。',
        err_workspace_not_found: '该工作区已不存在。',
        err_workspace_unavailable: '该工作区目录当前不可用。',
        err_invalid_skill_id: '技能引用无效。', err_not_found: '技能文件已不存在。',
        err_read_only_symlink: '技能管理页中的符号链接为只读。',
        err_permission_denied: 'DSH 没有修改这个文件的权限。',
        err_file_too_large: '文件超过 1 MiB 的编辑上限。',
        err_name_change_forbidden: '请使用“重命名”更改技能名称。',
        err_invalid_skill: '请先在源文件中修正 frontmatter，再使用表单编辑。',
        err_body_too_large: '请求内容过大。', err_local_owner_only: '只有本机 DSH 所有者可以管理技能。',
        err_network: '无法连接到 DSH Host。', err_generic: '操作失败。',
        err_yaml_invalid: 'frontmatter 不是有效的 YAML。',
        err_missing_frontmatter: '文件必须以 YAML frontmatter 开头。',
        err_unclosed_frontmatter: 'frontmatter 缺少结尾的 --- 行。',
        err_frontmatter_not_map: 'frontmatter 必须是字段映射。',
        err_invalid_file: '文件内容无效。', err_unreadable_skill: '无法读取技能文件。',
        err_file_in_use: '技能目录中有文件正被其他程序占用。',
        err_target_changed: '技能目录已在外部被修改。',
        err_bundle_too_large: '技能目录过大，无法在此安全删除。',
        err_invalid_body: '说明正文无效或过长。',
        err_invalid_content: '源文件内容无效。',
        err_method_not_allowed: '不支持此操作。', err_json_required: '请求格式无效。',
        err_invalid_json: '请求格式无效。', err_unknown_action: '不支持此操作。',
        err_bad_request: '请求无效。',
        err_resource_not_found: '资源文件已不存在。',
        err_invalid_resource_path: '请输入技能目录内的有效文件路径。',
        err_resource_protected: 'SKILL.md 请在“技能说明”中编辑。',
        err_resources_unsupported: '只有目录包技能可以包含资源文件。',
        err_resource_too_large: '资源文件在此处只能编辑不超过 256 KiB 的文本。',
        err_resource_parent_not_directory: '这个路径的上级不是文件夹。',
        err_invalid_version: '缺少文件版本。请重新加载文件后再试。',
        err_invalid_archive: '这不是有效的 ZIP 技能包。',
        err_invalid_archive_path: '技能包中包含不安全或不受支持的文件路径。',
        err_duplicate_archive_path: '技能包中包含重复或冲突的文件路径。',
        err_ambiguous_archive: '每个技能包只能导入一个技能。这个压缩包包含多个技能或无关的顶层文件。',
        err_missing_skill: '技能包中没有 SKILL.md 目录包或单个 Markdown 技能。',
        err_archive_too_large: '技能包超过导入导出的体积上限。',
        err_archive_too_many_files: '技能包中文件过多，最多支持 1000 个资源文件。',
        err_archive_failed: '无法生成技能包。',
        err_export_failed: '无法把技能包保存到下载文件夹。',
        err_rename_failed: '无法把技能移动到新名称的位置。',
        err_rename_rollback_failed: '重命名失败，且原文件未能完全恢复。请重新加载技能列表后再继续。',
      },
    }

    function readPref(key) {
      try { return window.localStorage.getItem(key) || '' } catch { return '' }
    }
    function writePref(key, value) {
      try {
        if (value) window.localStorage.setItem(key, value)
        else window.localStorage.removeItem(key)
      } catch {
        // Preference storage is optional; the panel still works without it.
      }
    }

    class ClientError extends Error {
      constructor(code, detail) {
        super(code)
        this.name = 'ClientError'
        this.code = code
        this.detail = detail
      }
    }

    async function api(action, payload) {
      let response
      try {
        response = await fetch(`${API}/${action}`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload || {}),
        })
      } catch {
        throw new ClientError('network')
      }
      let data
      try { data = await response.json() } catch { data = null }
      if (!response.ok) {
        throw new ClientError(data?.error?.code || 'request_failed', data?.error?.detail)
      }
      if (!data || typeof data !== 'object') throw new ClientError('request_failed')
      return data
    }

    function errorText(t, error) {
      const code = error && typeof error === 'object' && error.code ? error.code : 'request_failed'
      const key = `err_${code}`
      const text = t(key)
      if (text !== key) return text
      return error?.detail ? `${t('err_generic')} ${error.detail}` : t('err_generic')
    }

    function sourceLabel(t, kind) {
      const key = `source_${kind || 'other'}`
      const text = t(key)
      return text === key ? t('source_other') : text
    }

    function Svg({ size = 16, children, ...rest }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round',
        strokeLinejoin: 'round', 'aria-hidden': true, focusable: false, ...rest,
      }, children)
    }

    function SkillGlyph({ size = 18, active = false }) {
      return h(Svg, { size, style: { display: 'block', opacity: active ? 1 : 0.82 } },
        h('path', { d: 'M7 4.5h9.5a2 2 0 0 1 2 2v11.5A1.5 1.5 0 0 1 17 19.5H7A2.5 2.5 0 0 1 4.5 17V7A2.5 2.5 0 0 1 7 4.5Z' }),
        h('path', { d: 'M4.5 16.5A2 2 0 0 1 6.5 15H18.5' }),
        h('path', { d: 'M12 8v5M9.5 10.5h5' }))
    }

    function PlusGlyph() { return h(Svg, { size: 13 }, h('path', { d: 'M12 5v14M5 12h14' })) }
    function TrashGlyph() { return h(Svg, { size: 16 }, h('path', { d: 'M4 7h16M9 7V4h6v3M6.5 7l.8 13h9.4l.8-13M10 11v5M14 11v5' })) }
    function BackGlyph() { return h(Svg, { size: 16 }, h('path', { d: 'M15 5l-7 7 7 7' })) }
    function CloseGlyph() { return h(Svg, { size: 16 }, h('path', { d: 'M6 6l12 12M18 6L6 18' })) }
    function FileGlyph({ size = 15 } = {}) { return h(Svg, { size }, h('path', { d: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4' })) }
    function SearchGlyph() { return h(Svg, { size: 15 }, h('circle', { cx: 11, cy: 11, r: 6.5 }), h('path', { d: 'M16 16l4 4' })) }
    function RenameGlyph() { return h(Svg, { size: 15 }, h('path', { d: 'M4 20h4L19 9l-4-4L4 16v4Z' }), h('path', { d: 'M13.5 6.5l4 4' })) }
    function DownloadGlyph() { return h(Svg, { size: 15 }, h('path', { d: 'M12 3v12M8 11l4 4 4-4M4 20h16' })) }
    function UploadGlyph({ size = 15 } = {}) { return h(Svg, { size }, h('path', { d: 'M12 16V4M8 8l4-4 4 4M4 20h16' })) }
    function FolderGlyph({ size = 15 } = {}) { return h(Svg, { size }, h('path', { d: 'M3.5 6.5h6l2 2h9v10.5h-17z' })) }

    function readFileBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : ''
          const comma = result.indexOf(',')
          resolve(comma >= 0 ? result.slice(comma + 1) : '')
        }
        reader.onerror = () => reject(reader.error || new Error('read_failed'))
        reader.readAsDataURL(file)
      })
    }

    async function saveArchive(result) {
      const binary = window.atob(result.base64)
      const bytes = new Uint8Array(binary.length)
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
      const mediaType = result.mime || 'application/zip'
      const name = result.filename || 'skill.zip'
      const url = window.URL.createObjectURL(new Blob([bytes], { type: mediaType }))
      try {
        const bridge = window.dshDesktop && window.dshDesktop.fileActions
        if (bridge && typeof bridge.save === 'function') {
          const outcome = await bridge.save({ url, name, mediaType, mode: 'download' })
          return outcome?.status !== 'cancelled'
        }
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = name
        anchor.style.display = 'none'
        document.body.appendChild(anchor)
        try {
          anchor.click()
        } finally {
          anchor.remove()
        }
        return true
      } catch (error) {
        if (error instanceof ClientError) throw error
        throw new ClientError('export_failed')
      } finally {
        window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
      }
    }

    function Spinner({ label }) {
      return h('span', { className: 'skm-loading', role: 'status' },
        h('span', { className: 'skm-spinner', 'aria-hidden': true }), label)
    }

    function Modal({ title, closeLabel, onClose, children, footer, wide = false, busy = false }) {
      const ref = useRef(null)
      useEffect(() => {
        const dialog = ref.current
        if (dialog && !dialog.open) {
          if (typeof dialog.showModal === 'function') dialog.showModal()
          else dialog.setAttribute('open', '')
        }
      }, [])
      return h('dialog', {
        ref,
        className: `skm-dialog${wide ? ' skm-dialog-wide' : ''}`,
        onCancel: (event) => { event.preventDefault(); if (!busy) onClose?.() },
        onClick: (event) => { if (event.target === ref.current && !busy) onClose?.() },
      },
      h('div', { className: 'skm-dialog-head' },
        h('h2', null, title),
        h('button', {
          type: 'button', className: 'skm-iconbtn', onClick: onClose, disabled: busy,
          'aria-label': closeLabel || 'Close', title: closeLabel || 'Close',
        }, h(CloseGlyph))),
      h('div', { className: 'skm-dialog-body' }, children),
      footer ? h('div', { className: 'skm-dialog-foot' }, footer) : null)
    }

    function Switch({ checked, onChange, disabled, label, hint, id, onLabel, offLabel }) {
      const stateLabel = checked ? onLabel : offLabel
      return h('div', { className: 'skm-switch-row' },
        h('div', { className: 'skm-switch-copy' },
          h('label', { htmlFor: id, className: 'skm-label-strong' }, label),
          h('p', { className: 'skm-hint' }, hint)),
        h('div', { className: 'skm-switch-controls' },
          stateLabel ? h('span', { className: `skm-switch-state${checked ? ' is-on' : ''}` },
            h('span', { className: 'skm-switch-state-dot', 'aria-hidden': true }), stateLabel) : null,
          h('button', {
            id, type: 'button', role: 'switch', 'aria-checked': checked, disabled,
            className: `skm-switch${checked ? ' is-on' : ''}`,
            onClick: () => onChange(!checked),
          }, h('span', { className: 'skm-switch-knob', 'aria-hidden': true }))))
    }

    function CreateDialog({ t, scope, workspaceId, workspaces, onClose, onCreate, onCreated }) {
      const [name, setName] = useState('')
      const [description, setDescription] = useState('')
      const [whenToUse, setWhenToUse] = useState('')
      const [body, setBody] = useState('')
      const [targetScope, setTargetScope] = useState(scope)
      const [targetWorkspace, setTargetWorkspace] = useState(workspaceId || (workspaces.find(ws => ws.available)?.id ?? ''))
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const availableWorkspaces = workspaces.filter(ws => ws.available)

      async function submit(event) {
        event.preventDefault()
        setBusy(true)
        setError('')
        try {
          const created = await onCreate({
            scope: targetScope,
            ...(targetScope === 'workspace' ? { workspaceId: targetWorkspace } : {}),
            name, description, whenToUse,
            ...(body.trim() ? { body } : {}),
          })
          onCreated(created, targetScope, targetWorkspace)
          onClose()
        } catch (caught) {
          setError(errorText(t, caught))
        } finally {
          setBusy(false)
        }
      }

      return h(Modal, {
        title: t('create_title'), closeLabel: t('close'), onClose, busy, wide: true,
        footer: [
          h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: onClose, disabled: busy }, t('cancel')),
          h('button', { key: 'submit', type: 'submit', form: 'skm-create-form', className: 'skm-button skm-primary', disabled: busy }, busy ? t('creating') : t('create_submit')),
        ],
      },
      h('form', { id: 'skm-create-form', className: 'skm-form skm-settings-form', onSubmit: submit },
        error ? h('div', { className: 'skm-error', role: 'alert' }, error) : null,
        h('section', { id: 'skm-create-basic', className: 'skm-settings-card' },
          h('h3', { className: 'skm-settings-card-title' }, t('dialog_basic')),
          h('div', { className: 'skm-form-grid' },
            h('div', { className: 'skm-field' },
              h('label', { className: 'skm-label', htmlFor: 'skm-new-scope' }, t('create_scope')),
              h('select', {
                id: 'skm-new-scope', className: 'skm-input', value: targetScope,
                onChange: event => setTargetScope(event.target.value), disabled: busy,
                autoFocus: true,
              },
              h('option', { value: 'global' }, t('scope_global')),
              h('option', { value: 'workspace' }, t('scope_workspace')))),
            targetScope === 'workspace' ? h('div', { className: 'skm-field' },
              h('label', { className: 'skm-label', htmlFor: 'skm-new-workspace' }, t('workspace')),
              h('select', {
                id: 'skm-new-workspace', className: 'skm-input', value: targetWorkspace,
                onChange: event => setTargetWorkspace(event.target.value), disabled: busy,
              },
              availableWorkspaces.length === 0
                ? h('option', { value: '' }, t('workspace_none'))
                : availableWorkspaces.map(ws => h('option', { key: ws.id, value: ws.id }, ws.title)))) : null),
          h('div', { className: 'skm-field' },
            h('label', { className: 'skm-label', htmlFor: 'skm-new-name' }, t('create_name')),
            h('input', {
              id: 'skm-new-name', className: 'skm-input', value: name, required: true,
              maxLength: 80, spellCheck: false, autoComplete: 'off', disabled: busy,
              placeholder: 'review-checklist', onChange: event => setName(event.target.value),
            }),
            h('p', { className: 'skm-hint' }, t('create_name_hint'))),
          h('div', { className: 'skm-field' },
            h('label', { className: 'skm-label', htmlFor: 'skm-new-description' }, t('description')),
            h('textarea', {
              id: 'skm-new-description', className: 'skm-input', rows: 3, value: description,
              required: true, maxLength: 4000, disabled: busy, placeholder: t('create_desc_hint'),
              onChange: event => setDescription(event.target.value),
            }),
            h('p', { className: 'skm-hint' }, t('summary_runtime_hint')))),
        h('section', { id: 'skm-create-content', className: 'skm-settings-card' },
          h('h3', { className: 'skm-settings-card-title' }, t('dialog_content')),
          h('div', { className: 'skm-field' },
            h('label', { className: 'skm-label', htmlFor: 'skm-new-body' }, t('create_body')),
            h('textarea', {
              id: 'skm-new-body', className: 'skm-input skm-code', rows: 6, value: body,
              disabled: busy, placeholder: t('create_body_ph'),
              onChange: event => setBody(event.target.value),
            }),
            h('p', { className: 'skm-hint' }, t('instructions_runtime_hint'))),
          h('details', { className: 'skm-advanced' },
            h('summary', null, t('advanced_metadata')),
            h('div', { className: 'skm-advanced-body' },
              h('div', { className: 'skm-field' },
                h('label', { className: 'skm-label', htmlFor: 'skm-new-when' }, t('when')),
                h('textarea', {
                  id: 'skm-new-when', className: 'skm-input', rows: 2, value: whenToUse,
                  maxLength: 4000, disabled: busy, placeholder: t('when_ph'),
                  onChange: event => setWhenToUse(event.target.value),
                }),
                h('p', { className: 'skm-hint' }, t('when_runtime_hint'))))))))
    }

    function DeleteDialog({ t, item, root, dirty, onClose, onDelete }) {
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      async function remove() {
        setBusy(true)
        setError('')
        try {
          await onDelete()
          onClose()
        } catch (caught) {
          setError(errorText(t, caught))
        } finally {
          setBusy(false)
        }
      }
      return h(Modal, {
        title: t('delete_title'), closeLabel: t('close'), onClose, busy,
        footer: [
          h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: onClose, disabled: busy }, t('cancel')),
          h('button', { key: 'delete', type: 'button', className: 'skm-button skm-danger', onClick: remove, disabled: busy }, busy ? t('saving') : t('delete_confirm')),
        ],
      },
      h('div', { className: 'skm-form' },
        error ? h('div', { className: 'skm-error', role: 'alert' }, error) : null,
        h('p', { className: 'skm-dialog-lead' }, h('strong', null, item.name)),
        h('p', { className: 'skm-warning' }, t('delete_warning')),
        dirty ? h('p', { className: 'skm-warning' }, t('unsaved')) : null,
        h('div', { className: 'skm-kv' },
          h('span', { className: 'skm-kv-key' }, t('delete_path')),
          h('code', { className: 'skm-path' }, item.filePath || root)),
        item.format === 'bundle' ? h('div', { className: 'skm-kv' },
          h('span', { className: 'skm-kv-key' }, t('extra_files')),
          h('span', null, `${item.resourceCount ?? 0}${item.resourcesTruncated ? '+' : ''}`)) : null,
        item.format === 'bundle' ? h('p', { className: 'skm-hint' }, t('delete_directory_note')) : null))
    }

    function RenameDialog({ t, item, onClose, onRename }) {
      const currentName = item.name || item.displayName || ''
      const [name, setName] = useState(currentName)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      async function submit(event) {
        event.preventDefault()
        const next = name.trim()
        if (!next || next === currentName) return
        setBusy(true)
        setError('')
        try {
          await onRename(next)
          onClose()
        } catch (caught) {
          setError(errorText(t, caught))
        } finally {
          setBusy(false)
        }
      }

      return h(Modal, {
        title: t('rename_title'), closeLabel: t('close'), onClose, busy,
        footer: [
          h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: onClose, disabled: busy }, t('cancel')),
          h('button', {
            key: 'submit', type: 'submit', form: 'skm-rename-form', className: 'skm-button skm-primary',
            disabled: busy || !name.trim() || name.trim() === currentName,
          }, busy ? t('renaming') : t('rename_submit')),
        ],
      },
      h('form', { id: 'skm-rename-form', className: 'skm-form', onSubmit: submit },
        error ? h('div', { className: 'skm-error', role: 'alert' }, error) : null,
        h('p', { className: 'skm-dialog-lead' }, h('strong', null, currentName)),
        h('div', { className: 'skm-field' },
          h('label', { className: 'skm-label', htmlFor: 'skm-rename-name' }, t('rename_name')),
          h('input', {
            id: 'skm-rename-name', className: 'skm-input', value: name, required: true, maxLength: 80,
            spellCheck: false, autoComplete: 'off', disabled: busy, autoFocus: true,
            placeholder: 'review-checklist', onChange: event => setName(event.target.value),
          }),
          h('p', { className: 'skm-hint' }, t('create_name_hint'))),
        h('p', { className: 'skm-hint' }, t('rename_hint'))))
    }

    function ImportDialog({ t, scope, workspaceId, workspaces, onClose, onImport, onImported }) {
      const [targetScope, setTargetScope] = useState(scope)
      const [targetWorkspace, setTargetWorkspace] = useState(workspaceId || (workspaces.find(ws => ws.available)?.id ?? ''))
      const [fileName, setFileName] = useState('')
      const [fileSize, setFileSize] = useState(0)
      const [archive, setArchive] = useState('')
      const [name, setName] = useState('')
      const [reading, setReading] = useState(false)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const fileInput = useRef(null)
      const availableWorkspaces = workspaces.filter(ws => ws.available)

      async function chooseFile(event) {
        const file = event.target.files && event.target.files[0]
        setError('')
        setArchive('')
        setFileName('')
        setFileSize(0)
        if (!file) return
        if (file.size > MAX_IMPORT_ARCHIVE_BYTES) {
          setError(t('err_archive_too_large'))
          if (fileInput.current) fileInput.current.value = ''
          return
        }
        setReading(true)
        try {
          const encoded = await readFileBase64(file)
          if (!encoded) throw new ClientError('invalid_archive')
          setArchive(encoded)
          setFileName(file.name)
          setFileSize(file.size)
        } catch (caught) {
          setError(errorText(t, caught))
          if (fileInput.current) fileInput.current.value = ''
        } finally {
          setReading(false)
        }
      }

      async function submit(event) {
        event.preventDefault()
        if (reading) return
        if (!archive) {
          setError(t('import_no_file'))
          return
        }
        setBusy(true)
        setError('')
        try {
          const imported = await onImport({
            scope: targetScope,
            ...(targetScope === 'workspace' ? { workspaceId: targetWorkspace } : {}),
            archive,
            ...(name.trim() ? { name: name.trim() } : {}),
          })
          onImported(imported, targetScope, targetWorkspace)
          onClose()
        } catch (caught) {
          setError(errorText(t, caught))
        } finally {
          setBusy(false)
        }
      }

      return h(Modal, {
        title: t('import_title'), closeLabel: t('close'), onClose, busy, wide: true,
        footer: [
          h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: onClose, disabled: busy }, t('cancel')),
          h('button', {
            key: 'submit', type: 'submit', form: 'skm-import-form', className: 'skm-button skm-primary',
            disabled: busy || reading,
          }, busy ? t('importing') : t('import_submit')),
        ],
      },
      h('form', { id: 'skm-import-form', className: 'skm-form skm-settings-form', onSubmit: submit },
        error ? h('div', { className: 'skm-error', role: 'alert' }, error) : null,
        h('section', { id: 'skm-import-target', className: 'skm-settings-card' },
          h('h3', { className: 'skm-settings-card-title' }, t('dialog_target')),
          h('div', { className: 'skm-form-grid' },
            h('div', { className: 'skm-field' },
              h('label', { className: 'skm-label', htmlFor: 'skm-import-scope' }, t('create_scope')),
              h('select', {
                id: 'skm-import-scope', className: 'skm-input', value: targetScope, autoFocus: true,
                onChange: event => setTargetScope(event.target.value), disabled: busy,
              },
              h('option', { value: 'global' }, t('scope_global')),
              h('option', { value: 'workspace' }, t('scope_workspace')))),
            targetScope === 'workspace' ? h('div', { className: 'skm-field' },
              h('label', { className: 'skm-label', htmlFor: 'skm-import-workspace' }, t('workspace')),
              h('select', {
                id: 'skm-import-workspace', className: 'skm-input', value: targetWorkspace,
                onChange: event => setTargetWorkspace(event.target.value), disabled: busy,
              },
              availableWorkspaces.length === 0
                ? h('option', { value: '' }, t('workspace_none'))
                : availableWorkspaces.map(ws => h('option', { key: ws.id, value: ws.id }, ws.title)))) : null)),
        h('section', { id: 'skm-import-package', className: 'skm-settings-card' },
          h('h3', { className: 'skm-settings-card-title' }, t('dialog_package')),
          h('div', { className: 'skm-field' },
            h('label', { className: 'skm-label', htmlFor: 'skm-import-file' }, t('import_file')),
            h('input', {
              id: 'skm-import-file', ref: fileInput, type: 'file', className: 'skm-input skm-file-input',
              accept: '.zip,application/zip', disabled: busy || reading, onChange: chooseFile,
            }),
            h('p', { className: 'skm-hint' }, t('import_file_hint')),
            fileName ? h('p', { className: 'skm-file-meta' }, `${fileName} · ${(fileSize / 1024).toFixed(fileSize < 1024 * 100 ? 1 : 0)} KiB`) : null),
          h('div', { className: 'skm-field' },
            h('label', { className: 'skm-label', htmlFor: 'skm-import-name' }, t('import_name')),
            h('input', {
              id: 'skm-import-name', className: 'skm-input', value: name, maxLength: 80,
              spellCheck: false, autoComplete: 'off', disabled: busy || reading,
              placeholder: t('import_name_ph'), onChange: event => setName(event.target.value),
            }),
            h('p', { className: 'skm-hint' }, t('import_name_hint'))))))
    }

    function formatBytes(size) {
      if (size < 1024) return `${size} B`
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10240 ? 1 : 0)} KiB`
      return `${(size / (1024 * 1024)).toFixed(1)} MiB`
    }

    function CreateResourceDialog({ t, onClose, onCreate }) {
      const [path, setPath] = useState('')
      const [content, setContent] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      async function submit(event) {
        event.preventDefault()
        if (!path.trim()) return
        setBusy(true)
        setError('')
        try {
          await onCreate({ path: path.trim(), content })
          onClose()
        } catch (caught) {
          setError(errorText(t, caught))
        } finally {
          setBusy(false)
        }
      }

      return h(Modal, {
        title: t('resource_new_title'), closeLabel: t('close'), onClose, busy, wide: true,
        footer: [
          h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: onClose, disabled: busy }, t('cancel')),
          h('button', {
            key: 'submit', type: 'submit', form: 'skm-resource-create-form', className: 'skm-button skm-primary',
            disabled: busy || !path.trim(),
          }, busy ? t('resource_creating') : t('resource_create')),
        ],
      },
      h('form', { id: 'skm-resource-create-form', className: 'skm-form', onSubmit: submit },
        error ? h('div', { className: 'skm-error', role: 'alert' }, error) : null,
        h('div', { className: 'skm-field' },
          h('label', { className: 'skm-label', htmlFor: 'skm-resource-path' }, t('resource_path')),
          h('input', {
            id: 'skm-resource-path', className: 'skm-input', value: path, required: true, maxLength: 1024,
            spellCheck: false, autoComplete: 'off', disabled: busy, autoFocus: true,
            placeholder: t('resource_path_ph'), onChange: event => setPath(event.target.value),
          }),
          h('p', { className: 'skm-hint' }, t('resource_path_hint'))),
        h('div', { className: 'skm-field' },
          h('label', { className: 'skm-label', htmlFor: 'skm-resource-content' }, t('resource_content')),
          h('textarea', {
            id: 'skm-resource-content', className: 'skm-input skm-code', rows: 10, value: content,
            disabled: busy, placeholder: t('resource_content_ph'), spellCheck: false,
            onChange: event => setContent(event.target.value),
          }))))
    }

    function DeleteResourceDialog({ t, resource, onClose, onDelete }) {
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      async function remove() {
        setBusy(true)
        setError('')
        try {
          await onDelete({ path: resource.path, version: resource.version })
          onClose()
        } catch (caught) {
          setError(errorText(t, caught))
        } finally {
          setBusy(false)
        }
      }

      return h(Modal, {
        title: t('resource_delete_title'), closeLabel: t('close'), onClose, busy,
        footer: [
          h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: onClose, disabled: busy }, t('cancel')),
          h('button', { key: 'delete', type: 'button', className: 'skm-button skm-danger', onClick: remove, disabled: busy }, busy ? t('saving') : t('resource_delete')),
        ],
      },
      h('div', { className: 'skm-form' },
        error ? h('div', { className: 'skm-error', role: 'alert' }, error) : null,
        h('p', { className: 'skm-dialog-lead' }, h('code', { className: 'skm-path' }, resource.path)),
        h('p', { className: 'skm-warning' }, t('resource_delete_warning')),
        h('p', { className: 'skm-hint' }, t('resource_delete_note'))))
    }

    function ResourcePanel({ t, item, readOnly, onLoadResource, onCreateResource, onSaveResource, onDeleteResource, onDirtyChange, onNotify }) {
      const resources = Array.isArray(item.resources) ? item.resources : []
      const [selectedPath, setSelectedPath] = useState(null)
      const [detail, setDetail] = useState(null)
      const [content, setContent] = useState('')
      const [dirty, setDirty] = useState(false)
      const [loading, setLoading] = useState(false)
      const [saving, setSaving] = useState(false)
      const [error, setError] = useState(null)
      const [createOpen, setCreateOpen] = useState(false)
      const [deleteTarget, setDeleteTarget] = useState(null)
      const [discard, setDiscard] = useState(null)
      const requestId = useRef(0)

      useEffect(() => { onDirtyChange(dirty) }, [dirty, onDirtyChange])
      useEffect(() => () => { onDirtyChange(false) }, [onDirtyChange])

      function guard(action) {
        if (dirty) setDiscard({ run: action })
        else action()
      }

      async function openResource(path, force = false) {
        const request = ++requestId.current
        setSelectedPath(path)
        setLoading(true)
        setError(null)
        setDetail(null)
        if (force) setDirty(false)
        try {
          const result = await onLoadResource(path)
          if (request !== requestId.current) return
          setDetail(result)
          setContent(result.editable ? result.content : '')
          if (force) setDirty(false)
        } catch (caught) {
          if (request !== requestId.current) return
          setError(caught)
        } finally {
          if (request === requestId.current) setLoading(false)
        }
      }

      function closeResource() {
        guard(() => {
          requestId.current += 1
          setSelectedPath(null)
          setDetail(null)
          setContent('')
          setDirty(false)
          setError(null)
          setLoading(false)
        })
      }

      function selectResource(path) {
        if (path === selectedPath) return
        guard(() => openResource(path))
      }

      async function saveFile() {
        if (!detail || !detail.editable || !dirty || saving || readOnly) return
        setSaving(true)
        setError(null)
        try {
          const result = await onSaveResource({ path: detail.path, version: detail.version, content })
          setDetail(result.resource)
          setContent(result.resource.editable ? result.resource.content : '')
          setDirty(false)
          onNotify({ kind: 'ok', text: t('resource_saved') })
        } catch (caught) {
          setError(caught)
        } finally {
          setSaving(false)
        }
      }

      async function createFile(payload) {
        const result = await onCreateResource(payload)
        requestId.current += 1
        setSelectedPath(result.resource.path)
        setDetail(result.resource)
        setContent(result.resource.editable ? result.resource.content : '')
        setDirty(false)
        setError(null)
        setLoading(false)
        onNotify({ kind: 'ok', text: t('resource_created') })
      }

      async function deleteFile(payload) {
        await onDeleteResource(payload)
        requestId.current += 1
        setSelectedPath(null)
        setDetail(null)
        setContent('')
        setDirty(false)
        setError(null)
        setLoading(false)
        onNotify({ kind: 'ok', text: t('resource_deleted') })
      }

      const selectedRow = selectedPath !== null
      const listContent = selectedRow
        ? null
        : resources.length === 0
          ? h('div', { className: 'skm-resource-empty' },
            h('div', { className: 'skm-empty-icon' }, h(FolderGlyph, { size: 30 })),
            h('h3', null, t('resource_empty_title')),
            h('p', null, t('resource_empty_body')),
            h('button', {
              type: 'button', className: 'skm-button', disabled: readOnly, onClick: () => setCreateOpen(true),
            }, h(PlusGlyph), t('resource_new')))
          : h('div', { className: 'skm-resource-list' }, resources.map(entry => h('button', {
            key: entry.path, type: 'button', className: 'skm-resource-row', onClick: () => selectResource(entry.path),
          },
          h('span', { className: 'skm-resource-row-icon' }, h(FileGlyph)),
          h('code', { className: 'skm-resource-path' }, entry.path),
          h('span', { className: 'skm-resource-size' }, formatBytes(entry.size)))))

      const fileContent = selectedRow
        ? loading
          ? h('div', { className: 'skm-resource-state' }, h(Spinner, { label: t('resource_loading') }))
          : error && !detail
            ? h('div', { className: 'skm-resource-state' },
              h('div', { className: 'skm-error', role: 'alert' }, errorText(t, error)),
              h('button', { type: 'button', className: 'skm-button skm-button-small', onClick: () => openResource(selectedPath, true) }, t('reload')))
            : detail
              ? h(React.Fragment, null,
                error && !dirty ? h('div', { className: 'skm-error', role: 'alert' }, errorText(t, error)) : null,
                !detail.editable
                  ? h('div', { className: 'skm-note' }, t(detail.reason === 'too_large' ? 'resource_too_large' : 'resource_binary'))
                  : h('div', { className: 'skm-field' },
                    h('label', { className: 'skm-label', htmlFor: 'skm-resource-editor' }, `${detail.path} · ${formatBytes(detail.size)}`),
                    h('textarea', {
                      id: 'skm-resource-editor', className: 'skm-input skm-code skm-resource-input',
                      value: content, spellCheck: false, readOnly: readOnly, disabled: saving,
                      onChange: event => { setContent(event.target.value); setDirty(true); setError(null) },
                    })),
                error && dirty ? h('div', { className: 'skm-error', role: 'alert' },
                  h('span', null, errorText(t, error)),
                  (error.code === 'conflict' || error.code === 'resource_not_found' || error.code === 'not_found') ? h('button', {
                    type: 'button', className: 'skm-button skm-button-small', onClick: () => guard(() => openResource(selectedPath, true)),
                  }, t('reload')) : null) : null)
              : null
        : null

      return h('div', { className: 'skm-resource-panel' },
        readOnly ? h('div', { className: 'skm-note' }, t('resource_readonly')) : null,
        selectedRow
          ? h('div', { className: 'skm-resource-edit-head' },
            h('button', { type: 'button', className: 'skm-button skm-button-ghost skm-resource-back', onClick: closeResource },
              h(BackGlyph), t('extra_files')),
            h('code', { className: 'skm-resource-path' }, selectedPath),
            h('div', { className: 'skm-resource-actions' },
              detail && detail.editable ? h('button', {
                type: 'button', className: 'skm-button skm-primary',
                disabled: !dirty || saving || readOnly, onClick: saveFile,
              }, saving ? t('resource_saving') : t('resource_save')) : null,
              h('button', {
                type: 'button', className: 'skm-button skm-button-ghost skm-danger-text',
                disabled: !detail || saving || readOnly, onClick: () => setDeleteTarget(detail),
              }, h(TrashGlyph), t('resource_delete'))))
          : h('div', { className: 'skm-resource-list-head' },
            h('div', null,
              h('h3', null, t('extra_files')),
              h('p', { className: 'skm-hint' }, `${resources.length}${item.resourcesTruncated ? '+' : ''}`)),
            resources.length > 0 ? h('button', {
              type: 'button', className: 'skm-button', disabled: readOnly, onClick: () => setCreateOpen(true),
            }, h(PlusGlyph), t('resource_new')) : null),
        item.resourcesTruncated ? h('p', { className: 'skm-hint' }, t('resource_partial')) : null,
        item.resourcesTruncated && selectedRow ? null : listContent,
        selectedRow ? fileContent : null,
        dirty ? h('p', { className: 'skm-hint skm-resource-dirty' }, t('resource_dirty')) : null,
        createOpen ? h(CreateResourceDialog, {
          t, onClose: () => setCreateOpen(false), onCreate: createFile,
        }) : null,
        deleteTarget ? h(DeleteResourceDialog, {
          t, resource: deleteTarget,
          onClose: () => setDeleteTarget(null),
          onDelete: deleteFile,
        }) : null,
        discard ? h(Modal, {
          title: t('discard_title'), closeLabel: t('close'), onClose: () => setDiscard(null),
          footer: [
            h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: () => setDiscard(null) }, t('cancel')),
            h('button', { key: 'discard', type: 'button', className: 'skm-button skm-danger', onClick: () => {
              const action = discard.run
              setDiscard(null)
              setDirty(false)
              action()
            } }, t('discard_confirm')),
          ],
        },
        h('div', { className: 'skm-form' }, h('p', { className: 'skm-dialog-lead' }, t('resource_dirty')))) : null)
    }

    function Editor({
      t, item, onDirtyChange, onSave, onSaveRaw, onDelete, onReload, onBack,
      onRename, onExport, onNotify, onLoadResource, onCreateResource, onSaveResource, onDeleteResource,
    }) {
      const [form, setForm] = useState({ description: '', whenToUse: '', modelInvocable: true, userInvocable: true, body: '' })
      const [raw, setRaw] = useState('')
      const [formDirty, setFormDirty] = useState(false)
      const [resourceDirty, setResourceDirty] = useState(false)
      const [tab, setTab] = useState('skill')
      const [saving, setSaving] = useState(false)
      const [exporting, setExporting] = useState(false)
      const [error, setError] = useState(null)
      const readOnly = Boolean(item.readOnly)
      const invalid = item.invalid !== undefined
      const canEditSource = invalid && typeof item.content === 'string' && !readOnly
      const hasResourcesTab = item.format === 'bundle'
      const dirty = formDirty || resourceDirty
      const onResourceDirty = useCallback((value) => { setResourceDirty(value) }, [])

      useEffect(() => {
        setForm({
          description: item.description || '',
          whenToUse: item.whenToUse || '',
          modelInvocable: item.modelInvocable !== false,
          userInvocable: item.userInvocable !== false,
          body: item.body || '',
        })
        setRaw(typeof item.content === 'string' ? item.content : '')
        setFormDirty(false)
        setError(null)
      }, [item.id, item.version])

      useEffect(() => { setTab('skill') }, [item.id])
      useEffect(() => { onDirtyChange(dirty) }, [dirty, onDirtyChange])
      useEffect(() => () => { onDirtyChange(false) }, [onDirtyChange])

      function change(field, value) {
        setForm(current => ({ ...current, [field]: value }))
        setFormDirty(true)
        setError(null)
      }

      async function save() {
        if (!formDirty || saving || readOnly) return
        setSaving(true)
        setError(null)
        try {
          if (invalid) await onSaveRaw(raw)
          else await onSave(form)
        } catch (caught) {
          setError(caught)
        } finally {
          setSaving(false)
        }
      }

      async function exportSkill() {
        if (dirty || exporting || readOnly || invalid) return
        setExporting(true)
        setError(null)
        try {
          const saved = await onExport()
          if (saved !== false) onNotify({ kind: 'ok', text: t('exported') })
        } catch (caught) {
          setError(caught)
        } finally {
          setExporting(false)
        }
      }

      const badges = []
      if (invalid) badges.push(h('span', { key: 'invalid', className: 'skm-badge skm-badge-danger' }, t('invalid')))
      if (readOnly) badges.push(h('span', { key: 'readonly', className: 'skm-badge' }, t('read_only')))
      if (!invalid && !form.modelInvocable && !form.userInvocable) badges.push(h('span', { key: 'hidden', className: 'skm-badge skm-badge-warn' }, t('hidden')))
      const resourceTotal = Array.isArray(item.resources) ? item.resources.length : (item.resourceCount || 0)
      const resourcesCountLabel = hasResourcesTab ? ` ${resourceTotal}${item.resourcesTruncated ? '+' : ''}` : ''

      return h('div', { className: 'skm-editor-wrap' },
        h('div', { className: 'skm-detail-head' },
          h('button', { type: 'button', className: 'skm-back skm-button skm-button-ghost', onClick: onBack }, h(BackGlyph), t('back')),
          h('div', { className: 'skm-detail-title' },
            h('div', { className: 'skm-detail-heading' },
              h('h2', null, item.displayName || item.name),
              h('div', { className: 'skm-badges' },
                h('span', { className: 'skm-badge' }, item.format === 'bundle' ? t('format_bundle') : t('format_flat')),
                dirty ? h('span', { key: 'dirty', className: 'skm-badge skm-badge-accent' }, t('unsaved')) : null,
                ...badges)),
            form.description ? h('p', { className: 'skm-detail-desc' }, form.description) : null),
          h('div', { className: 'skm-detail-actions' },
            h('button', {
              type: 'button', className: 'skm-button skm-button-ghost',
              onClick: onRename, disabled: saving || exporting || readOnly || invalid || dirty,
              title: dirty ? t('action_needs_save') : invalid ? t('err_invalid_skill') : undefined,
            }, h(RenameGlyph), t('rename')),
            h('button', {
              type: 'button', className: 'skm-button skm-button-ghost',
              onClick: exportSkill, disabled: saving || exporting || readOnly || invalid || dirty,
              title: dirty ? t('action_needs_save') : invalid ? t('err_invalid_skill') : undefined,
            }, h(DownloadGlyph), exporting ? t('exporting') : t('export_zip')),
            h('button', {
              type: 'button', className: 'skm-button skm-button-ghost skm-danger-text',
              onClick: onDelete, disabled: saving || exporting || readOnly,
            }, h(TrashGlyph), t('delete')))
        ),
        h('div', { className: 'skm-editor' },
          error ? h('div', { className: 'skm-error', role: 'alert' },
            h('span', null, errorText(t, error)),
            (error.code === 'conflict' || error.code === 'not_found') ? h('button', {
              type: 'button', className: 'skm-button skm-button-small', onClick: onReload, disabled: saving,
            }, t('reload')) : null) : null,
          readOnly ? h('div', { className: 'skm-note' }, t('read_only_hint')) : null,
          hasResourcesTab ? h('div', { className: 'skm-tabs', role: 'group', 'aria-label': t('editor_tabs') },
            h('button', {
              type: 'button', className: tab === 'skill' ? 'is-active' : '', 'aria-pressed': tab === 'skill',
              onClick: () => setTab('skill'),
            }, t('tab_skill')),
            h('button', {
              type: 'button', className: tab === 'resources' ? 'is-active' : '', 'aria-pressed': tab === 'resources',
              onClick: () => setTab('resources'),
            }, `${t('tab_resources')}${resourcesCountLabel}`)) : null,
          h('div', { hidden: tab !== 'skill', className: 'skm-tab-panel' },
            invalid ? h('div', { className: 'skm-note skm-note-danger' },
            h('strong', null, t('source_file_error')),
            h('div', { className: 'skm-note-detail' }, errorText(t, { code: item.invalid }))) : null,
            invalid ? h('div', { className: 'skm-field' },
            h('label', { className: 'skm-label', htmlFor: 'skm-source' }, t('source_file')),
            (canEditSource || (typeof item.content === 'string' && !readOnly))
              ? h('textarea', {
                id: 'skm-source', className: 'skm-input skm-code skm-source-input', value: raw, spellCheck: false,
                disabled: saving, onChange: event => { setRaw(event.target.value); setFormDirty(true); setError(null) },
              })
              : h('p', { className: 'skm-hint' }, t('no_editor')))
            : [
              h('div', { key: 'description', className: 'skm-field' },
                h('label', { className: 'skm-label', htmlFor: 'skm-description' }, t('description')),
                h('textarea', {
                  id: 'skm-description', className: 'skm-input', rows: 3, maxLength: 4000, value: form.description,
                  disabled: saving || readOnly, placeholder: t('description_ph'),
                  onChange: event => change('description', event.target.value),
                }),
                h('p', { className: 'skm-hint' }, t('summary_runtime_hint'))),
              h('div', { key: 'switches', className: 'skm-switch-group' },
                h(Switch, {
                  id: 'skm-model-access', checked: form.modelInvocable, disabled: saving || readOnly,
                  label: t('model_access'), hint: t('model_access_hint'), onLabel: t('switch_on'), offLabel: t('switch_off'),
                  onChange: value => change('modelInvocable', value),
                }),
                h(Switch, {
                  id: 'skm-user-access', checked: form.userInvocable, disabled: saving || readOnly,
                  label: t('user_access'), hint: t('user_access_hint'), onLabel: t('switch_on'), offLabel: t('switch_off'),
                  onChange: value => change('userInvocable', value),
                })),
              h('div', { key: 'body', className: 'skm-field' },
                h('label', { className: 'skm-label', htmlFor: 'skm-body' }, t('instructions')),
                h('textarea', {
                  id: 'skm-body', className: 'skm-input skm-code skm-body-input', rows: 16, value: form.body,
                  disabled: saving || readOnly, placeholder: t('instructions_ph'),
                  onChange: event => change('body', event.target.value),
                }),
                h('p', { className: 'skm-hint' }, t('instructions_runtime_hint'))),
              h('details', { key: 'advanced', className: 'skm-advanced' },
                h('summary', null, t('advanced_metadata')),
                h('div', { className: 'skm-advanced-body' },
                  h('div', { className: 'skm-field' },
                    h('label', { className: 'skm-label', htmlFor: 'skm-when' }, t('when')),
                    h('textarea', {
                      id: 'skm-when', className: 'skm-input', rows: 2, maxLength: 4000, value: form.whenToUse,
                      disabled: saving || readOnly, placeholder: t('when_ph'),
                      onChange: event => change('whenToUse', event.target.value),
                    }),
                    h('p', { className: 'skm-hint' }, t('when_runtime_hint'))))),
              item.format === 'bundle' && item.resourceCount > 0 ? h('div', { key: 'resources', className: 'skm-kv' },
                h('span', { className: 'skm-kv-key' }, t('resource_count')),
                h('span', null, `${item.resourceCount}${item.resourcesTruncated ? '+' : ''}`)) : null,
            ],
            h('div', { className: 'skm-editor-foot' },
              h('button', {
                type: 'button', className: 'skm-button skm-primary', onClick: save,
                disabled: !formDirty || saving || readOnly,
              }, saving ? t('saving') : t('save')),
              h('span', { className: 'skm-hint' }, formDirty ? t('unsaved') : null))),
          hasResourcesTab ? h('div', { hidden: tab !== 'resources', className: 'skm-tab-panel' },
            h(ResourcePanel, {
              key: item.id, t, item, readOnly,
              onLoadResource, onCreateResource, onSaveResource, onDeleteResource,
              onDirtyChange: onResourceDirty, onNotify,
            })) : null))
    }

    function Panel({ t }) {
      const [initialized, setInitialized] = useState(false)
      const [scope, setScope] = useState('workspace')
      const [workspaceId, setWorkspaceId] = useState(() => readPref(PREF_WORKSPACE))
      const [workspaces, setWorkspaces] = useState([])
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [tick, setTick] = useState(0)
      const [selectedId, setSelectedId] = useState(null)
      const [item, setItem] = useState(null)
      const [itemLoading, setItemLoading] = useState(false)
      const [itemError, setItemError] = useState(null)
      const [dirty, setDirty] = useState(false)
      const [discard, setDiscard] = useState(null)
      const [createOpen, setCreateOpen] = useState(false)
      const [importOpen, setImportOpen] = useState(false)
      const [renameOpen, setRenameOpen] = useState(false)
      const [deleteTarget, setDeleteTarget] = useState(null)
      const [notice, setNotice] = useState(null)
      const [search, setSearch] = useState('')
      const itemRequest = useRef(0)

      useEffect(() => {
        let cancelled = false
        api('state', { scope: 'global', ...(workspaceId ? { workspaceId } : {}) }).then(result => {
          if (cancelled) return
          const nextWorkspaces = result.workspaces || []
          setWorkspaces(nextWorkspaces)
          const remembered = readPref(PREF_WORKSPACE)
          const chosen = nextWorkspaces.find(ws => ws.id === remembered && ws.available)
            || nextWorkspaces.find(ws => ws.available)
            || null
          if (chosen && chosen.id !== workspaceId) setWorkspaceId(chosen.id)
          else if (!chosen && workspaceId) setWorkspaceId('')
          setInitialized(true)
        }).catch(caught => {
          if (cancelled) return
          setError(caught)
          setLoading(false)
          setInitialized(true)
        })
        return () => { cancelled = true }
      }, [])

      useEffect(() => {
        if (!initialized) return
        if (scope === 'workspace' && !workspaceId) {
          setLoading(false)
          return
        }
        let cancelled = false
        setLoading(true)
        setError(null)
        api('state', { scope, ...(workspaceId ? { workspaceId } : {}) }).then(result => {
          if (cancelled) return
          setData(result)
          setWorkspaces(result.workspaces || [])
          setLoading(false)
        }).catch(caught => {
          if (cancelled) return
          setError(caught)
          setLoading(false)
        })
        return () => { cancelled = true }
      }, [initialized, scope, workspaceId, tick])

      useEffect(() => { if (initialized) writePref(PREF_WORKSPACE, workspaceId) }, [initialized, workspaceId])
      useEffect(() => {
        if (!notice) return undefined
        const timer = window.setTimeout(() => setNotice(null), 3600)
        return () => window.clearTimeout(timer)
      }, [notice])

      const freshData = data && data.scope === scope && (scope === 'global' || data.workspace?.id === workspaceId) ? data : null
      const effectiveRoot = freshData ? data.root : (data?.root || '')

      const cancelItemRequest = useCallback(() => {
        itemRequest.current += 1
        setSelectedId(null)
        setItem(null)
        setItemLoading(false)
        setItemError(null)
        setDirty(false)
      }, [])

      const navigate = useCallback((action) => {
        if (dirty) setDiscard({ run: action })
        else action()
      }, [dirty])

      function changeScope(next) {
        if (next === scope) return
        navigate(() => {
          cancelItemRequest()
          setScope(next)
          setSearch('')
        })
      }

      function changeWorkspace(next) {
        if (next === workspaceId) return
        navigate(() => {
          cancelItemRequest()
          setWorkspaceId(next)
          setSearch('')
        })
      }

      function openSkill(id) {
        if (id === selectedId) return
        navigate(() => {
          const request = ++itemRequest.current
          setSelectedId(id)
          setItem(null)
          setItemError(null)
          setItemLoading(true)
          setDirty(false)
          api('item', { scope, ...(workspaceId ? { workspaceId } : {}), id }).then(result => {
            if (request !== itemRequest.current) return
            setItem(result)
            setItemLoading(false)
          }).catch(caught => {
            if (request !== itemRequest.current) return
            setItemError(caught)
            setItemLoading(false)
          })
        })
      }

      const reloadItem = useCallback(async () => {
        if (!selectedId) return
        const request = ++itemRequest.current
        setItemError(null)
        setItemLoading(true)
        try {
          const result = await api('item', { scope, ...(workspaceId ? { workspaceId } : {}), id: selectedId })
          if (request !== itemRequest.current) return
          setItem(result)
        } catch (caught) {
          if (request === itemRequest.current) setItemError(caught)
        } finally {
          if (request === itemRequest.current) setItemLoading(false)
        }
      }, [selectedId, scope, workspaceId])

      async function saveStructured(payload) {
        const updated = await api('save', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id, version: item.version, ...payload,
        })
        setItem(updated)
        setTick(value => value + 1)
        setNotice({ kind: 'ok', text: t('saved') })
        return updated
      }

      async function saveRaw(content) {
        const updated = await api('saveRaw', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id, version: item.version, content,
        })
        setItem(updated)
        setTick(value => value + 1)
        setNotice({ kind: 'ok', text: t('saved') })
        return updated
      }

      async function renameCurrent(nextName) {
        const renamed = await api('rename', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id, version: item.version, name: nextName,
        })
        itemRequest.current += 1
        setSelectedId(renamed.id)
        setItem(renamed)
        setItemLoading(false)
        setItemError(null)
        setDirty(false)
        setTick(value => value + 1)
        setNotice({ kind: 'ok', text: t('renamed') })
        return renamed
      }

      async function exportCurrent() {
        const result = await api('export', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id,
        })
        return saveArchive(result)
      }

      async function loadResource(path) {
        return api('resource', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id, path,
        })
      }

      async function createResource(payload) {
        const result = await api('resourceSave', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id, path: payload.path, content: payload.content,
        })
        setItem(result.item)
        setTick(value => value + 1)
        return result
      }

      async function saveResource(payload) {
        const result = await api('resourceSave', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id,
          path: payload.path, version: payload.version, content: payload.content,
        })
        setItem(result.item)
        setTick(value => value + 1)
        return result
      }

      async function deleteResource(payload) {
        const result = await api('resourceDelete', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: item.id,
          path: payload.path, version: payload.version,
        })
        setItem(result.item)
        setTick(value => value + 1)
        return result
      }

      async function deleteCurrent() {
        if (!deleteTarget) return
        await api('delete', {
          scope, ...(workspaceId ? { workspaceId } : {}), id: deleteTarget.id, version: deleteTarget.version,
        })
        setDeleteTarget(null)
        cancelItemRequest()
        setTick(value => value + 1)
        setNotice({ kind: 'ok', text: t('deleted') })
      }

      async function createSkill(payload) {
        return api('create', payload)
      }

      async function importSkill(payload) {
        return api('import', payload)
      }

      function createdSkill(created, targetScope, targetWorkspace) {
        cancelItemRequest()
        setScope(targetScope)
        if (targetScope === 'workspace' && targetWorkspace) setWorkspaceId(targetWorkspace)
        setSelectedId(created.id)
        setItem(created)
        setItemLoading(false)
        setItemError(null)
        setDirty(false)
        setTick(value => value + 1)
        setNotice({ kind: 'ok', text: t('created') })
      }

      function importedSkill(imported, targetScope, targetWorkspace) {
        cancelItemRequest()
        setScope(targetScope)
        if (targetScope === 'workspace' && targetWorkspace) setWorkspaceId(targetWorkspace)
        setSelectedId(imported.id)
        setItem(imported)
        setItemLoading(false)
        setItemError(null)
        setDirty(false)
        setTick(value => value + 1)
        setNotice({ kind: 'ok', text: t('imported') })
      }

      const availableWorkspaces = workspaces.filter(ws => ws.available)
      const noWorkspace = !workspaceId || availableWorkspaces.length === 0
      const itemList = freshData && Array.isArray(freshData.items) ? freshData.items : []
      const searchTerm = search.trim().toLowerCase()
      const visibleItems = searchTerm
        ? itemList.filter(entry =>
          (entry.displayName || entry.name || '').toLowerCase().includes(searchTerm)
          || (entry.description || '').toLowerCase().includes(searchTerm)
          || (entry.whenToUse || '').toLowerCase().includes(searchTerm))
        : itemList
      const hasSelection = selectedId !== null
      const showDetailError = itemError && !itemLoading

      const rootLabel = scope === 'global' ? t('path_global') : t('path_workspace')
      const scopeRoot = freshData?.root || (scope === 'workspace' ? freshData?.workspace?.skillDir : '') || ''

      return h('div', { className: `skm-page${hasSelection ? ' skm-has-selection' : ''}` },
        h('style', null, CSS),
        loading && freshData ? h('div', { className: 'skm-progress', 'aria-hidden': true }) : null,
        h('header', { className: 'skm-header' },
          h('h1', { className: 'skm-title' }, t('title')),
          h('div', { className: 'skm-heading-actions' },
            h('button', {
              type: 'button', className: 'skm-button skm-import-button',
              onClick: () => navigate(() => setImportOpen(true)),
            }, h(UploadGlyph), t('import_skill')),
            h('button', {
              type: 'button', className: 'skm-button skm-primary skm-new-button',
              onClick: () => navigate(() => setCreateOpen(true)),
            }, h(PlusGlyph), t('new_skill')))),
        h('div', { className: 'skm-toolbar' },
          h('div', { className: 'skm-segmented', role: 'group', 'aria-label': t('create_scope') },
            h('button', {
              type: 'button', className: scope === 'workspace' ? 'is-active' : '', 'aria-pressed': scope === 'workspace',
              onClick: () => changeScope('workspace'),
            }, t('scope_workspace')),
            h('button', {
              type: 'button', className: scope === 'global' ? 'is-active' : '', 'aria-pressed': scope === 'global',
              onClick: () => changeScope('global'),
            }, t('scope_global'))),
          h('label', { className: 'skm-inline-field' },
            h('span', { className: 'skm-label-inline' }, t('workspace_context')),
            h('select', {
              className: 'skm-input skm-select', value: workspaceId, disabled: availableWorkspaces.length === 0,
              onChange: event => changeWorkspace(event.target.value),
              title: scope === 'global' ? t('context_hint') : undefined,
            },
            availableWorkspaces.length === 0
              ? h('option', { value: '' }, t('workspace_none'))
              : availableWorkspaces.map(ws => h('option', { key: ws.id, value: ws.id }, ws.title)))),
          h('div', { className: 'skm-toolbar-spacer' })),
        freshData ? h('div', { className: 'skm-pathbar' },
          h('span', { className: 'skm-path-label' }, rootLabel),
          h('code', { className: 'skm-path' }, scopeRoot),
          !freshData.rootExists ? h('span', { className: 'skm-badge' }, t('not_created')) : null,
          scope === 'global' ? h('span', { className: 'skm-path-context' }, `${t('context_hint')}`) : null) : null,
        error && !freshData ? h('div', { className: 'skm-state' },
          h('div', { className: 'skm-error', role: 'alert' }, errorText(t, error)),
          h('button', { type: 'button', className: 'skm-button', onClick: () => setTick(value => value + 1) }, t('retry'))) : null,
        !freshData && loading && !error ? h('div', { className: 'skm-state' }, h(Spinner, { label: t('loading') })) : null,
        !freshData && !loading && !error && scope === 'workspace' && !workspaceId ? h('div', { className: 'skm-state' },
          h('div', { className: 'skm-empty-icon' }, h(SkillGlyph, { size: 30 })),
          h('h3', { className: 'skm-empty-title' }, t('no_workspace_title')),
          h('p', null, t('no_workspace_body'))) : null,
        freshData ? h('div', { className: 'skm-body' },
          h('aside', { className: 'skm-list', 'aria-label': t('title') },
            error ? h('div', { className: 'skm-inline-error', role: 'alert' },
              h('span', null, errorText(t, error)),
              h('button', { type: 'button', className: 'skm-button skm-button-small', onClick: () => setTick(value => value + 1) }, t('retry'))) : null,
            scope === 'workspace' && noWorkspace
              ? h('div', { className: 'skm-empty' },
                h('h3', null, t('no_workspace_title')), h('p', null, t('no_workspace_body')))
              : h(React.Fragment, null,
                h('div', { className: 'skm-list-tools' },
                  h('div', { className: 'skm-search-field' },
                    h(SearchGlyph),
                    h('input', {
                      type: 'search', className: 'skm-search', value: search,
                      placeholder: t('search_skills'), 'aria-label': t('search_skills'),
                      onChange: event => setSearch(event.target.value),
                    }))),
                visibleItems.length === 0
                  ? h('div', { className: 'skm-empty' },
                    h('div', { className: 'skm-empty-icon' }, h(SkillGlyph, { size: 58 })),
                    h('h3', null, t('empty_title')), h('p', null, t('empty_body')),
                    h('button', {
                      type: 'button', className: 'skm-button skm-empty-action',
                      onClick: () => navigate(() => setCreateOpen(true)),
                    }, t('new_skill')))
                  : h('div', { className: 'skm-items' }, visibleItems.map(entry => h(ItemRow, {
                    key: entry.id, t, entry, selected: entry.id === selectedId,
                    onOpen: () => openSkill(entry.id),
                  }))),
                h(OtherSources, { t, data: freshData }))),
          h('section', { className: 'skm-detail', 'aria-label': t('title') },
            itemLoading ? h('div', { className: 'skm-state' }, h(Spinner, { label: t('loading') })) : null,
            showDetailError ? h('div', { className: 'skm-state' },
              h('button', { type: 'button', className: 'skm-button skm-button-ghost', onClick: () => { cancelItemRequest() } }, h(BackGlyph), t('back')),
              h('div', { className: 'skm-error', role: 'alert' }, errorText(t, itemError)),
              h('button', { type: 'button', className: 'skm-button', onClick: reloadItem }, t('retry'))) : null,
            item && !itemLoading ? h(Editor, {
              t, item, onDirtyChange: setDirty,
              onSave: saveStructured, onSaveRaw: saveRaw,
              onDelete: () => setDeleteTarget(item),
              onReload: reloadItem,
              onBack: () => navigate(() => cancelItemRequest()),
              onRename: () => setRenameOpen(true),
              onExport: exportCurrent,
              onNotify: setNotice,
              onLoadResource: loadResource,
              onCreateResource: createResource,
              onSaveResource: saveResource,
              onDeleteResource: deleteResource,
            }) : null,
            !item && !itemLoading && !showDetailError ? h('div', { className: 'skm-state skm-state-empty' },
              h('div', { className: 'skm-empty-icon' }, h(SkillGlyph, { size: 32 })),
              h('p', null, t('select_skill'))) : null)) : null,
        notice ? h('div', { className: `skm-toast${notice.kind === 'error' ? ' is-error' : ''}`, role: 'status' }, notice.text) : null,
        createOpen ? h(CreateDialog, {
          t, scope, workspaceId, workspaces,
          onClose: () => setCreateOpen(false),
          onCreate: createSkill, onCreated: createdSkill,
        }) : null,
        importOpen ? h(ImportDialog, {
          t, scope, workspaceId, workspaces,
          onClose: () => setImportOpen(false),
          onImport: importSkill, onImported: importedSkill,
        }) : null,
        renameOpen && item ? h(RenameDialog, {
          t, item,
          onClose: () => setRenameOpen(false),
          onRename: renameCurrent,
        }) : null,
        deleteTarget ? h(DeleteDialog, {
          t, item: deleteTarget, root: effectiveRoot, dirty,
          onClose: () => setDeleteTarget(null), onDelete: deleteCurrent,
        }) : null,
        discard ? h(Modal, {
          title: t('discard_title'), closeLabel: t('close'), onClose: () => setDiscard(null),
          footer: [
            h('button', { key: 'cancel', type: 'button', className: 'skm-button', onClick: () => setDiscard(null) }, t('cancel')),
            h('button', { key: 'discard', type: 'button', className: 'skm-button skm-danger', onClick: () => {
              const action = discard.run
              setDiscard(null)
              setDirty(false)
              action()
            } }, t('discard_confirm')),
          ],
        },
        h('div', { className: 'skm-form' }, h('p', { className: 'skm-dialog-lead' }, t('discard_body')))) : null)
    }

    function ItemRow({ t, entry, selected, onOpen }) {
      const badges = []
      if (entry.invalid) badges.push(h('span', { key: 'invalid', className: 'skm-badge skm-badge-danger' }, t('invalid')))
      if (entry.readOnly) badges.push(h('span', { key: 'readonly', className: 'skm-badge' }, t('read_only')))
      if (entry.overridesGlobal) badges.push(h('span', { key: 'override', className: 'skm-badge skm-badge-accent' }, t('overrides_global')))
      if (entry.shadowedBy) badges.push(h('span', { key: 'shadowed', className: 'skm-badge skm-badge-warn' }, `${t('shadowed')}${sourceLabel(t, entry.shadowedBy)}`))
      if (!entry.invalid && entry.modelInvocable === false && entry.userInvocable === false) badges.push(h('span', { key: 'hidden', className: 'skm-badge skm-badge-warn' }, t('hidden')))
      return h('button', {
        type: 'button', className: `skm-item${selected ? ' is-selected' : ''}`,
        'aria-pressed': selected, onClick: onOpen,
      },
      h('span', { className: 'skm-item-icon' }, h(FileGlyph)),
      h('span', { className: 'skm-item-copy' },
        h('span', { className: 'skm-item-title' }, entry.displayName || entry.name),
        entry.description ? h('span', { className: 'skm-item-desc' }, entry.description) : null,
        badges.length ? h('span', { className: 'skm-badges' }, badges) : null))
    }

    function OtherSources({ t, data }) {
      const other = data.other || []
      return h('details', { className: 'skm-other' },
        h('summary', null, h('span', null, t('other_title')), h('span', { className: 'skm-count' }, String(other.length))),
        h('div', { className: 'skm-other-body' },
          h('p', { className: 'skm-hint' }, t('other_hint')),
          !data.effectiveAvailable
            ? h('p', { className: 'skm-hint' }, t('other_unavailable'))
            : other.length === 0
              ? h('p', { className: 'skm-hint' }, t('other_empty'))
              : other.map((entry, index) => h('div', { key: `${entry.name}-${index}`, className: 'skm-other-item' },
                h('div', { className: 'skm-other-head' },
                  h('strong', null, entry.name),
                  h('span', { className: 'skm-badge' }, sourceLabel(t, entry.sourceKind))),
                h('p', { className: 'skm-other-desc' }, entry.description)))))
    }

    const CSS = `
.skm-page{--skm-line:var(--dsw-alias-border-l1);--skm-soft:var(--dsw-alias-bg-layer-2);position:relative;display:flex;flex-direction:column;height:100%;min-height:0;box-sizing:border-box;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;padding-top:var(--dsh-frame-top-clearance,0px);isolation:isolate}
.skm-page *{box-sizing:border-box}
.skm-page button,.skm-page input,.skm-page select,.skm-page textarea{font:inherit}
.skm-header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 28px 16px}
.skm-title{margin:0;font-size:22px;line-height:1.3;font-weight:620;letter-spacing:-.01em}
.skm-subtitle{margin:5px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5}
.skm-toolbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:0 28px 16px}
.skm-toolbar-spacer{flex:1;min-width:4px}
.skm-segmented{display:inline-flex;padding:3px;gap:2px;border:1px solid var(--skm-line);border-radius:10px;background:var(--skm-soft)}
.skm-segmented button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:6px 14px;border-radius:7px;font-size:13px;font-weight:560;cursor:pointer}
.skm-segmented button.is-active{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 3px color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.skm-inline-field{display:flex;align-items:center;gap:8px;min-width:0}
.skm-label-inline{font-size:12px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.skm-select{max-width:240px;padding:7px 28px 7px 10px}
.skm-button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:34px;padding:0 12px;border:1px solid var(--skm-line);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;font-weight:540;line-height:1;cursor:pointer;transition:background .12s,border-color .12s,box-shadow .12s}
.skm-button:hover:not(:disabled){background:var(--skm-soft);border-color:var(--dsw-alias-border-l2)}
.skm-button:focus-visible,.skm-iconbtn:focus-visible,.skm-switch:focus-visible,.skm-item:focus-visible,.skm-segmented button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.skm-button:disabled{opacity:.48;cursor:not-allowed}
.skm-primary{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--skm-line));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-brand-primary);font-weight:600}
.skm-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 17%,var(--dsw-alias-bg-layer-1));border-color:var(--dsw-alias-brand-primary)}
.skm-button-ghost{border-color:transparent;background:transparent}
.skm-button-small{min-height:28px;padding:0 9px;font-size:12px}
.skm-danger{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,var(--skm-line));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);font-weight:600}
.skm-danger-text{color:var(--dsw-alias-state-error-primary)}
.skm-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);border-radius:8px;cursor:pointer}
.skm-iconbtn:hover{background:var(--skm-soft);color:var(--dsw-alias-label-primary)}
.skm-pathbar{display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:0 28px 14px;border-bottom:1px solid var(--skm-line);min-height:28px}
.skm-path-label{font-size:12px;font-weight:580;color:var(--dsw-alias-label-secondary)}
.skm-path{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;color:var(--dsw-alias-label-secondary);word-break:break-all}
.skm-path-context{font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.8}
.skm-body{display:grid;grid-template-columns:minmax(270px,340px) minmax(0,1fr);flex:1;min-height:0}
.skm-list{border-right:1px solid var(--skm-line);overflow:auto;min-height:0;padding-bottom:18px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 38%,var(--dsw-alias-bg-base))}
.skm-list-tools{padding:14px 14px 8px;position:sticky;top:0;z-index:1;background:color-mix(in srgb,var(--dsw-alias-bg-base) 92%,transparent);backdrop-filter:blur(8px)}
.skm-input{display:block;width:100%;padding:8px 10px;border:1px solid var(--skm-line);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.45;transition:border-color .12s,box-shadow .12s}
.skm-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.75}
.skm-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent)}
.skm-input:disabled{opacity:.62;cursor:not-allowed}
textarea.skm-input{resize:vertical}
select.skm-input{cursor:pointer}
.skm-search{padding-left:11px}
.skm-items{display:flex;flex-direction:column}
.skm-item{display:flex;align-items:flex-start;gap:10px;width:100%;padding:11px 14px;border:0;border-left:2px solid transparent;background:transparent;text-align:left;color:inherit;cursor:pointer}
.skm-item:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.skm-item.is-selected{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);border-left-color:var(--dsw-alias-brand-primary)}
.skm-item-icon{padding-top:2px;color:var(--dsw-alias-label-secondary);flex:none}
.skm-item.is-selected .skm-item-icon{color:var(--dsw-alias-brand-primary)}
.skm-item-copy{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
.skm-item-title{font-size:13px;font-weight:600;line-height:1.35;word-break:break-word}
.skm-item-desc{font-size:12px;line-height:1.45;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.skm-badges{display:flex;flex-wrap:wrap;gap:4px}
.skm-badge{display:inline-flex;align-items:center;border:1px solid var(--skm-line);border-radius:999px;padding:2px 7px;font-size:10.5px;line-height:1.4;color:var(--dsw-alias-label-secondary);font-weight:520;white-space:nowrap}
.skm-badge-accent{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--skm-line));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent)}
.skm-badge-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,var(--skm-line))}
.skm-badge-warn{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--skm-line))}
.skm-detail{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:auto}
.skm-editor-wrap{display:flex;flex-direction:column;min-height:100%}
.skm-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:20px 26px 14px;border-bottom:1px solid var(--skm-line);position:sticky;top:0;background:color-mix(in srgb,var(--dsw-alias-bg-base) 94%,transparent);backdrop-filter:blur(10px);z-index:2}
.skm-detail-title{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}
.skm-detail-title h2{margin:0;font-size:18px;line-height:1.35;font-weight:620;word-break:break-word}
.skm-detail-actions{display:flex;align-items:center;gap:8px;flex:none}
.skm-back{display:none}
.skm-editor{display:flex;flex-direction:column;gap:16px;padding:20px 26px 24px;max-width:900px;width:100%}
.skm-form{display:flex;flex-direction:column;gap:14px}
.skm-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.skm-field{display:flex;flex-direction:column;gap:6px;min-width:0}
.skm-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}
.skm-label-strong{font-size:13px;font-weight:600;line-height:1.4;display:block}
.skm-hint{margin:0;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.skm-code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12.5px;line-height:1.6;tab-size:2}
.skm-body-input{min-height:320px}
.skm-source-input{min-height:420px}
.skm-switch-group{display:flex;flex-direction:column;border:1px solid var(--skm-line);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 55%,transparent);overflow:hidden}
.skm-switch-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:13px 14px}
.skm-switch-row+.skm-switch-row{border-top:1px solid var(--skm-line)}
.skm-switch-copy{min-width:0}
.skm-switch-copy p{margin-top:3px}
.skm-switch{position:relative;flex:none;width:36px;height:21px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--skm-soft);cursor:pointer;transition:background .14s,border-color .14s}
.skm-switch-knob{position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:var(--dsw-alias-label-primary);transition:transform .14s}
.skm-switch.is-on{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.skm-switch.is-on .skm-switch-knob{transform:translateX(15px);background:var(--dsw-alias-bg-base)}
.skm-switch:disabled{opacity:.5;cursor:not-allowed}
.skm-editor-foot{display:flex;align-items:center;justify-content:flex-end;gap:12px;padding-top:14px;border-top:1px solid var(--skm-line);position:sticky;bottom:0;background:linear-gradient(to top,var(--dsw-alias-bg-base) 72%,transparent);padding-bottom:4px}
.skm-error,.skm-note,.skm-warning,.skm-inline-error{border-radius:9px;font-size:12.5px;line-height:1.5}
.skm-error,.skm-inline-error{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,var(--skm-line));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-state-error-primary);padding:10px 12px}
.skm-inline-error{margin:0 14px 10px}
.skm-note{padding:10px 12px;border:1px solid var(--skm-line);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.skm-note-danger{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--skm-line));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 6%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary)}
.skm-note-danger strong{color:var(--dsw-alias-state-error-primary)}
.skm-note-detail{margin-top:4px;color:var(--dsw-alias-label-secondary);font-size:12px}
.skm-warning{padding:9px 11px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,var(--skm-line));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary)}
.skm-empty,.skm-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;color:var(--dsw-alias-label-secondary);padding:34px 22px}
.skm-state{flex:1;min-height:220px}
.skm-state-empty{height:100%}
.skm-empty h3{margin:0;font-size:14px;color:var(--dsw-alias-label-primary);font-weight:600}
.skm-empty p,.skm-state p{margin:0;font-size:12.5px;line-height:1.55;max-width:360px}
.skm-empty-icon{display:flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:14px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.skm-other{margin:16px 14px 0;border-top:1px solid var(--skm-line);padding-top:12px}
.skm-other summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-size:12px;font-weight:620;color:var(--dsw-alias-label-secondary);list-style:none}
.skm-other summary::-webkit-details-marker{display:none}
.skm-count{min-width:20px;text-align:center;border-radius:999px;background:var(--skm-soft);padding:1px 6px;font-size:10.5px}
.skm-other-body{display:flex;flex-direction:column;gap:12px;padding:10px 0 4px}
.skm-other-item{display:flex;flex-direction:column;gap:4px}
.skm-other-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px}
.skm-other-desc{margin:0;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.skm-loading{display:inline-flex;align-items:center;gap:9px;font-size:13px}
.skm-spinner{width:16px;height:16px;border:2px solid var(--skm-line);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:skm-spin .8s linear infinite}
@keyframes skm-spin{to{transform:rotate(360deg)}}
.skm-progress{position:absolute;top:0;left:0;right:0;height:2px;overflow:hidden;z-index:6;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.skm-progress::after{content:"";position:absolute;inset:0;background:var(--dsw-alias-brand-primary);animation:skm-progress 1.1s ease-in-out infinite}
@keyframes skm-progress{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
.skm-dialog{width:min(520px,calc(100vw - 32px));max-height:calc(100dvh - 48px);padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 24px 70px color-mix(in srgb,var(--dsw-alias-label-primary) 26%,transparent);overflow:hidden}
.skm-dialog-wide{width:min(720px,calc(100vw - 32px))}
.skm-dialog::backdrop{background:color-mix(in srgb,var(--dsw-alias-label-primary) 26%,transparent)}
.skm-dialog[open]{display:flex;flex-direction:column}
.skm-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px 12px;border-bottom:1px solid var(--skm-line)}
.skm-dialog-head h2{margin:0;font-size:16px;line-height:1.4;font-weight:620}
.skm-dialog-body{padding:16px 18px;overflow:auto;min-height:0}
.skm-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 18px 16px;border-top:1px solid var(--skm-line)}
.skm-dialog-lead{margin:0;font-size:13px;line-height:1.55}
.skm-kv{display:flex;align-items:flex-start;gap:10px;font-size:12px;line-height:1.55}
.skm-kv-key{flex:none;min-width:96px;color:var(--dsw-alias-label-secondary)}
.skm-toast{position:absolute;right:22px;bottom:20px;padding:9px 13px;border:1px solid var(--skm-line);border-radius:9px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:12.5px;box-shadow:0 8px 26px color-mix(in srgb,var(--dsw-alias-label-primary) 15%,transparent);z-index:7}
.skm-toast.is-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--skm-line));color:var(--dsw-alias-state-error-primary)}
@media (max-width:860px){
  .skm-header{padding:18px 16px 12px}
  .skm-toolbar{padding:0 16px 12px}
  .skm-pathbar{padding:0 16px 12px}
  .skm-body{grid-template-columns:minmax(0,1fr)}
  .skm-list{border-right:0}
  .skm-page:not(.skm-has-selection) .skm-detail{display:none}
  .skm-page.skm-has-selection .skm-list{display:none}
  .skm-back{display:inline-flex}
  .skm-detail-head{padding:14px 16px 12px;flex-wrap:wrap}
  .skm-detail-title{order:3;flex-basis:100%}
  .skm-editor{padding:16px}
  .skm-form-grid{grid-template-columns:minmax(0,1fr)}
  .skm-toast{right:14px;bottom:14px;left:14px}
}
@media (max-width:560px){
  .skm-toolbar-spacer{display:none}
  .skm-toolbar .skm-primary{margin-left:auto}
  .skm-inline-field{width:100%}
  .skm-select{max-width:none;flex:1}
  .skm-subtitle{font-size:12px}
}
@media (prefers-reduced-motion:reduce){
  .skm-page *{animation-duration:.001ms!important;transition-duration:.001ms!important}
}

/* Centered management column, following the Automation tasks page:
   960px content, 28px heading inset, underline-free filter chips, and a
   36px full-width search field. */
.skm-page{display:block;overflow:auto;position:relative;scrollbar-gutter:stable}
.skm-header,.skm-toolbar,.skm-pathbar,.skm-body,.skm-state{box-sizing:border-box;width:100%;max-width:calc(960px + 2 * clamp(24px,4vw,48px));margin-left:auto;margin-right:auto;padding-left:clamp(24px,4vw,48px);padding-right:clamp(24px,4vw,48px)}
.skm-header{flex-wrap:wrap;padding-top:28px;padding-bottom:24px;align-items:center;gap:16px}
.skm-title{margin:0;font-size:20px;line-height:28px;font-weight:500;letter-spacing:0}
.skm-heading-actions{display:flex;flex:none;align-items:center;gap:16px;white-space:nowrap}
.skm-new-button{height:32px;min-height:32px;padding:0 12px;border-radius:var(--dsw-radius-md);gap:6px;font-size:13px;line-height:20px;font-weight:500}
.skm-primary{border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-label-primary);color:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-base));font-weight:500}
.skm-primary:hover:not(:disabled){border-color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 86%,var(--dsw-alias-label-secondary))}
.skm-toolbar{gap:8px 12px;padding-top:0;padding-bottom:0;margin-bottom:14px}
.skm-segmented{gap:8px;padding:0;border:0;border-radius:0;background:transparent}
.skm-segmented button{height:28px;padding:0 10px;border-radius:8px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:14px;line-height:22px;font-weight:400}
.skm-segmented button.is-active{background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft));color:var(--dsw-alias-label-primary);box-shadow:none;font-weight:500}
.skm-toolbar .skm-inline-field{margin-left:auto}
.skm-select{height:32px;padding-top:0;padding-bottom:0;border-color:transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:13px}
.skm-select:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-pathbar{padding-top:0;padding-bottom:16px;border-bottom:0;gap:8px}
.skm-body{display:block;padding-top:0;padding-bottom:48px}
.skm-list{border-right:0;overflow:visible;padding-bottom:0;background:transparent}
.skm-list-tools{padding:0 0 14px;position:static;background:transparent;backdrop-filter:none}
.skm-search-field{display:flex;align-items:center;gap:8px;height:36px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3,var(--skm-line));border-radius:12px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));background:transparent;transition:border-color .15s}
.skm-search-field:hover{border-color:var(--dsw-alias-border-l2,var(--skm-line))}
.skm-search-field:focus-within{border-color:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary))}
.skm-search-field svg{flex:none;width:14px;height:14px}
.skm-search{flex:1;min-width:0;width:100%;height:100%;padding:0;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font-size:14px}
.skm-search::placeholder{color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));opacity:1}
.skm-search::-webkit-search-cancel-button{display:none}
.skm-inline-error{margin:0 0 14px}
.skm-items{gap:2px}
.skm-item{align-items:flex-start;gap:12px;padding:8px;border:0;border-radius:16px;background:transparent}
.skm-item:hover{background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-item.is-selected{border-left:0;background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-item-icon{flex:none;width:16px;height:20px;margin-top:2px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.skm-item.is-selected .skm-item-icon{color:var(--dsw-alias-label-secondary)}
.skm-item-copy{gap:2px}
.skm-item-title{font-size:14px;line-height:23px;font-weight:500}
.skm-item-desc{font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.skm-empty{padding:48px 20px;gap:0;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:14px;line-height:1.6}
.skm-empty-icon{width:110px;height:88px;margin-bottom:12px;border-radius:24px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 75%,transparent);color:var(--dsw-alias-label-caption,var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary)))}
.skm-empty h3{margin:0;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:14px;line-height:1.6;font-weight:400}
.skm-empty p{margin:0;max-width:420px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:13px;line-height:1.55}
.skm-empty-action{margin-top:16px;height:32px;min-height:32px;padding:0 12px;border-radius:10px;border-color:var(--dsw-alias-border-l3,var(--skm-line));background:transparent}
.skm-other{margin:20px 0 0;padding-top:12px}
.skm-other summary{font-weight:500;color:var(--dsw-alias-label-secondary)}
.skm-detail{display:block;overflow:visible}
.skm-page:not(.skm-has-selection) .skm-detail{display:none}
.skm-page.skm-has-selection .skm-list,.skm-page.skm-has-selection .skm-toolbar,.skm-page.skm-has-selection .skm-pathbar{display:none}
.skm-detail-head{position:sticky;top:0;z-index:3;align-items:center;padding:12px 0 16px;border-bottom:1px solid var(--skm-line);background:color-mix(in srgb,var(--dsw-alias-bg-base) 94%,transparent);backdrop-filter:blur(10px)}
.skm-back{display:inline-flex;min-height:30px;padding:0 6px 0 4px;color:var(--dsw-alias-label-secondary)}
.skm-detail-title{gap:6px}
.skm-detail-title h2{font-size:20px;line-height:28px;font-weight:500}
.skm-editor{max-width:760px;margin:0 auto;padding:20px 0 24px;gap:20px}
.skm-editor .skm-input{border-radius:10px;border-color:var(--dsw-alias-border-l3,var(--skm-line))}
.skm-editor .skm-field{gap:8px}
.skm-editor .skm-label{font-size:13px;font-weight:500}
.skm-editor-foot{background:linear-gradient(to top,var(--dsw-alias-bg-base) 78%,transparent)}
.skm-toast{position:fixed}
@media (max-width:767px){
  .skm-header,.skm-toolbar,.skm-pathbar,.skm-body,.skm-state{padding-left:20px;padding-right:20px}
  .skm-header{padding-top:22px;padding-bottom:18px;gap:12px}
  .skm-toolbar{gap:10px}
  .skm-toolbar .skm-inline-field{width:auto;margin-left:auto}
  .skm-toolbar-spacer{display:none}
  .skm-detail-head{padding:8px 0 14px;align-items:flex-start}
  .skm-detail-title{order:3;flex-basis:100%}
  .skm-editor{padding:16px 0 24px}
  .skm-form-grid{grid-template-columns:minmax(0,1fr)}
  .skm-toast{right:14px;bottom:14px;left:14px}
}
@media (max-width:480px){
  .skm-toolbar .skm-inline-field{width:100%;margin-left:0}
  .skm-select{flex:1;max-width:none}
  .skm-new-button{padding:0 11px}
}

/* 0.2.0: package import/export, rename, and resource editing. */
.skm-import-button{height:32px;min-height:32px;padding:0 12px;border-radius:var(--dsw-radius-md);gap:6px;font-size:13px;line-height:20px;font-weight:500}
.skm-detail-head{flex-wrap:wrap;row-gap:10px}
.skm-detail-actions{flex-wrap:wrap;justify-content:flex-end}
.skm-detail-actions .skm-button{min-height:30px}
.skm-file-input{max-width:100%;padding:7px 10px;cursor:pointer}
.skm-file-input::file-selector-button{margin-right:10px;padding:3px 9px;border:1px solid var(--dsw-alias-border-l2,var(--skm-line));border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.skm-file-meta{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
.skm-tabs{display:flex;align-items:center;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--skm-line)}
.skm-tabs button{height:28px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:14px;line-height:22px;font-weight:400;cursor:pointer}
.skm-tabs button:hover{background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-tabs button.is-active{background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft));color:var(--dsw-alias-label-primary);font-weight:500}
.skm-tabs button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.skm-tab-panel{display:flex;flex-direction:column;gap:20px;min-width:0}
.skm-tab-panel[hidden]{display:none}
.skm-resource-panel{display:flex;flex-direction:column;gap:16px;min-width:0}
.skm-resource-list-head{display:flex;align-items:center;justify-content:space-between;gap:16px}
.skm-resource-list-head h3{margin:0;font-size:14px;line-height:22px;font-weight:500}
.skm-resource-list-head .skm-hint{margin-top:2px}
.skm-resource-list{display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--skm-line);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 55%,transparent)}
.skm-resource-row{display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border:0;background:transparent;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}
.skm-resource-row+.skm-resource-row{border-top:1px solid var(--skm-line)}
.skm-resource-row:hover{background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-resource-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.skm-resource-row-icon{display:flex;flex:none;align-items:center;color:var(--dsw-alias-label-secondary)}
.skm-resource-path{flex:1;min-width:0;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12.5px;line-height:1.6;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.skm-resource-size{flex:none;font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.skm-resource-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:36px 16px;text-align:center;color:var(--dsw-alias-label-secondary)}
.skm-resource-empty .skm-empty-icon{width:56px;height:56px;margin-bottom:4px;border-radius:16px}
.skm-resource-empty h3{margin:0;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6;font-weight:500}
.skm-resource-empty p{margin:0;max-width:400px;font-size:13px;line-height:1.55}
.skm-resource-empty .skm-button{margin-top:8px}
.skm-resource-edit-head{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.skm-resource-back{min-height:30px;padding:0 6px 0 4px;color:var(--dsw-alias-label-secondary)}
.skm-resource-edit-head .skm-resource-path{flex:1 1 180px;font-size:13px;font-weight:500}
.skm-resource-actions{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-left:auto}
.skm-resource-input{min-height:360px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12.5px;line-height:1.6;tab-size:2}
.skm-resource-state{display:flex;flex-direction:column;align-items:center;gap:12px;padding:34px 16px}
.skm-resource-dirty{margin:0}
@media (max-width:767px){
  .skm-detail-actions{margin-left:auto}
  .skm-resource-edit-head{align-items:flex-start}
  .skm-resource-actions{width:100%;margin-left:0}
}
@media (max-width:480px){
  .skm-import-button{padding:0 10px}
  .skm-resource-list-head{align-items:flex-start}
}

/* Secondary dialogs follow the application's Settings panel: a white panel
   with the 28px surface radius, a compact title row, and single-page forms
   grouped into official settings cards. No navigation rail is added for
   short forms that fit comfortably on one page. */
.skm-dialog{width:min(480px,calc(100vw - 32px));max-height:calc(100dvh - 48px);padding:0;border:0;border-radius:var(--dsw-radius-panel,28px);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent,0 12px 32px #00000014);overflow:hidden}
.skm-dialog-wide{width:min(680px,calc(100vw - 32px))}
.skm-dialog::backdrop{background:var(--dsw-alias-bg-mask-1,#0000003d);backdrop-filter:var(--dsw-mask-blur,none)}
.skm-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:20px 14px 8px 24px;border-bottom:0}
.skm-dialog-head h2{margin:0;font-size:16px;line-height:24px;font-weight:500;color:var(--dsw-alias-label-primary)}
.skm-dialog .skm-iconbtn{width:28px;height:28px;border-radius:var(--dsw-radius-sm,8px);color:var(--dsw-alias-label-primary)}
.skm-dialog .skm-iconbtn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-dialog-body{padding:8px 24px 24px;overflow:auto;min-height:0}
.skm-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:8px 24px 24px;border-top:0}
.skm-dialog .skm-dialog-lead{margin:0;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary)}
.skm-dialog .skm-form{gap:16px}
.skm-dialog .skm-form-grid{gap:16px}
.skm-dialog .skm-field{gap:8px}
.skm-dialog .skm-label{font-size:14px;line-height:22px;font-weight:500;color:var(--dsw-alias-label-primary)}
.skm-dialog .skm-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary))}
.skm-dialog .skm-input{display:block;width:100%;min-height:40px;padding:9px 12px;border:0.5px solid transparent;border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;box-shadow:none}
.skm-dialog textarea.skm-input{min-height:auto;padding:10px 12px}
.skm-dialog select.skm-input{padding-right:30px}
.skm-dialog .skm-input::placeholder{color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));opacity:1}
.skm-dialog .skm-input:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary));box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary)) 16%,transparent)}
.skm-dialog .skm-code{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:13px;line-height:1.6}
.skm-dialog .skm-button{box-sizing:border-box;min-height:36px;padding:0 14px;border:0.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md,12px);background:transparent;color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;font-weight:400;gap:6px}
.skm-dialog .skm-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,var(--dsw-alias-interactive-bg-hover,var(--skm-soft)));border-color:var(--dsw-alias-border-l3)}
.skm-dialog .skm-button.skm-primary{border:0.5px solid var(--dsw-alias-label-primary);background:var(--dsw-alias-label-primary);color:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-base));font-weight:500}
.skm-dialog .skm-button.skm-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 86%,var(--dsw-alias-label-secondary));border-color:var(--dsw-alias-label-primary)}
.skm-dialog .skm-button.skm-danger{border-color:transparent;background:transparent;color:var(--dsw-alias-state-error-primary);font-weight:500}
.skm-dialog .skm-button.skm-danger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-danger,color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent));border-color:transparent}
.skm-dialog .skm-button:disabled{opacity:.4}
.skm-dialog .skm-file-input{padding:5px 8px;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-1))}
.skm-dialog .skm-file-input::file-selector-button{margin-right:12px;height:32px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;cursor:pointer}
.skm-dialog .skm-file-meta{margin:0;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:12px;line-height:18px;overflow-wrap:anywhere}
.skm-dialog .skm-dialog-body>.skm-form:not(.skm-settings-form){padding:16px;border:0.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l4,var(--skm-line)));border-radius:var(--dsw-radius-xl,20px);background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-2))}

.skm-dialog.skm-settings-dialog{width:min(824px,calc(100vw - 48px));height:min(800px,calc(100dvh - 48px));max-height:none;border-radius:var(--dsw-radius-panel,28px);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));box-shadow:var(--dsw-elevation-prominent,0 12px 32px #00000014)}
.skm-dialog.skm-settings-dialog[open]{display:grid;grid-template-columns:212px minmax(0,1fr);grid-template-rows:54px minmax(0,1fr);grid-template-areas:"title header" "nav options"}
.skm-settings-title{grid-area:title;min-width:0;display:flex;align-items:flex-start;padding:22px 12px 8px 24px}
.skm-settings-title h2{margin:0;min-width:0;overflow:hidden;color:var(--dsw-alias-label-primary);font-size:16px;line-height:24px;font-weight:500;text-overflow:ellipsis;white-space:nowrap}
.skm-settings-header{grid-area:header;display:flex;align-items:flex-start;justify-content:flex-end;gap:8px;padding:20px 14px 8px 10px}
.skm-dialog-close{display:inline-flex;flex:none;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer}
.skm-dialog-close:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-dialog-close:disabled{opacity:.4;cursor:not-allowed}
.skm-dialog-close:focus-visible,.skm-settings-navcell:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,var(--dsw-alias-brand-primary)))}
.skm-settings-nav{grid-area:nav;min-width:0;min-height:0;display:flex;flex-direction:column;padding:10px 12px 0;overflow-y:auto}
.skm-settings-navlist{display:flex;flex-direction:column;gap:4px}
.skm-settings-dialog .skm-settings-navcell{display:flex;align-items:center;gap:8px;box-sizing:border-box;width:100%;height:40px;padding:9px 16px 9px 12px;border:0;border-radius:var(--dsw-radius-md,12px);background:transparent;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:14px;line-height:22px;font-weight:400;text-align:left;cursor:pointer}
.skm-settings-navcell:hover{background:var(--dsw-alias-interactive-bg-hover,var(--skm-soft))}
.skm-settings-navcell.is-active{background:var(--dsw-specific-sidebar-nav-item-active,var(--dsw-alias-interactive-bg-hover,var(--skm-soft)))}
.skm-settings-navicon{display:flex;flex:none;align-items:center;justify-content:center}
.skm-settings-navlabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.skm-settings-options{grid-area:options;min-width:0;min-height:0;display:flex;flex-direction:column;padding:0 24px 24px;overflow:hidden}
.skm-settings-scroll{flex:1;min-height:0;overflow-y:auto;padding:4px 2px 8px}
.skm-settings-foot{display:flex;flex:none;align-items:center;justify-content:flex-end;gap:8px;padding-top:16px}
.skm-settings-form{gap:16px}
.skm-settings-form .skm-form-grid{gap:16px}
.skm-settings-card{display:flex;flex-direction:column;gap:16px;min-width:0;padding:16px;border:0.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l4,var(--skm-line)));border-radius:var(--dsw-radius-xl,20px);background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-2))}
.skm-settings-card-title{margin:0;color:var(--dsw-alias-label-primary);font-size:16px;line-height:24px;font-weight:500}
@media (max-width:720px){
  .skm-dialog.skm-settings-dialog{width:calc(100vw - 24px);height:min(800px,calc(100dvh - 24px))}
  .skm-dialog.skm-settings-dialog[open]{grid-template-columns:minmax(0,1fr);grid-template-rows:54px auto minmax(0,1fr);grid-template-areas:"title" "nav" "options"}
  .skm-settings-title{padding-right:48px}
  .skm-settings-header{grid-area:title;justify-self:end;align-self:start}
  .skm-settings-nav{flex-direction:row;padding:0 12px 10px;overflow-x:auto;overflow-y:hidden}
  .skm-settings-navlist{flex-direction:row;gap:4px}
  .skm-settings-dialog .skm-settings-navcell{flex:none;width:auto}
  .skm-settings-options{padding:0 16px 16px}
}
@media (max-width:480px){
  .skm-dialog{width:calc(100vw - 24px);max-height:calc(100dvh - 24px)}
  .skm-dialog-head{padding-left:18px;padding-right:12px}
  .skm-dialog-body{padding-left:16px;padding-right:16px}
  .skm-dialog-foot{padding-left:16px;padding-right:16px}
  .skm-settings-title{padding-left:18px}
  .skm-settings-card{padding:14px}
  .skm-dialog .skm-form-grid{grid-template-columns:minmax(0,1fr)}
}

/* Compatibility metadata stays editable but is not part of the primary
   routing-and-instructions flow. */
.skm-advanced{padding-top:14px;border-top:1px solid var(--dsw-alias-border-l2,var(--skm-line))}
.skm-advanced>summary{display:flex;align-items:center;gap:8px;list-style:none;cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px;font-weight:500;user-select:none}
.skm-advanced>summary::-webkit-details-marker{display:none}
.skm-advanced>summary::before{content:"";flex:none;width:6px;height:6px;margin-left:2px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);transition:transform .12s}
.skm-advanced[open]>summary::before{transform:rotate(45deg)}
.skm-advanced>summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;border-radius:4px}
.skm-advanced-body{display:flex;flex-direction:column;gap:12px;padding-top:14px}

/* Skill detail follows the application's plugin detail and settings form:
   a 22px page title with a secondary summary, compact official field
   typography, and status pills beside the standard 36x20 switches. */
.skm-detail-head{align-items:flex-start;padding-top:16px;padding-bottom:18px}
.skm-detail-title{gap:0}
.skm-detail-heading{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0}
.skm-detail-heading h2{margin:0;color:var(--dsw-alias-label-primary);font-size:22px;line-height:1.35;font-weight:500;letter-spacing:-.015em;overflow-wrap:anywhere}
.skm-detail-heading .skm-badges{gap:6px}
.skm-detail-desc{margin:8px 0 0;color:var(--dsw-alias-label-secondary);font-size:14px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
.skm-detail-actions{gap:10px}
.skm-detail-actions .skm-button{min-height:36px;padding:0 10px;border-radius:var(--dsw-radius-md,12px);font-size:13px;line-height:20px;gap:6px}
.skm-back{min-height:36px}

.skm-tabs{height:38px;gap:28px;padding:0;border-bottom:0.5px solid var(--dsw-alias-border-l3,var(--skm-line))}
.skm-tabs button{height:100%;padding:0 0 10px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:14px;line-height:22px;font-weight:400}
.skm-tabs button:hover{background:transparent;color:var(--dsw-alias-label-primary)}
.skm-tabs button.is-active{padding:0 0 10px;border-bottom-color:var(--dsw-alias-label-primary);border-radius:0;background:transparent;color:var(--dsw-alias-label-primary);font-weight:500;box-shadow:none}

.skm-editor .skm-field{gap:6px}
.skm-editor .skm-label{color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;font-weight:500}
.skm-editor .skm-label-strong{color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;font-weight:500}
.skm-editor .skm-hint{margin:0;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:12px;line-height:1.5}
.skm-editor .skm-input{padding:8px 12px;border:0.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5}
.skm-editor input.skm-input{height:34px;padding:0 12px}
.skm-editor textarea.skm-input{padding:8px 12px}
.skm-editor .skm-code{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:13px;line-height:1.6}

.skm-editor .skm-switch-group{border:0.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l4));border-radius:var(--dsw-radius-xl,20px);background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-2))}
.skm-editor .skm-switch-row{padding:16px}
.skm-editor .skm-switch-row+.skm-switch-row{border-top:0.5px solid var(--dsw-alias-border-l2)}
.skm-editor .skm-switch-copy p{margin:4px 0 0}
.skm-switch-controls{display:flex;flex:none;align-items:center;gap:10px}
.skm-switch-state{display:inline-flex;flex:none;align-items:center;gap:5px;min-height:20px;padding:1px 7px;border-radius:5px;background:var(--dsw-alias-bg-module-platform,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-secondary);font-size:11px;line-height:16px;font-weight:500;white-space:nowrap}
.skm-switch-state.is-on{background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);color:var(--dsw-alias-state-success-primary)}
.skm-switch-state-dot{flex:none;width:6px;height:6px;border-radius:999px;background:var(--dsw-alias-label-tertiary)}
.skm-switch-state.is-on .skm-switch-state-dot{background:var(--dsw-alias-state-success-primary)}
.skm-editor .skm-switch{position:relative;flex:none;width:36px;height:20px;padding:2px;border:0;border-radius:999px;background:var(--dsw-alias-border-l3);cursor:pointer;transition:background .12s}
.skm-editor .skm-switch-knob{position:static;display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-switch-thumb,#fff);transition:transform .12s ease,background .12s}
.skm-editor .skm-switch.is-on{border-color:transparent;background:var(--dsw-alias-brand-primary)}
.skm-editor .skm-switch.is-on .skm-switch-knob{transform:translateX(16px);background:var(--dsw-alias-label-primary-foreground)}
.skm-editor .skm-switch:disabled{opacity:.5;cursor:default}

.skm-editor-foot{position:static;justify-content:flex-start;gap:12px;padding-top:16px;padding-bottom:0;border-top:0;background:transparent}
.skm-editor-foot .skm-button.skm-primary{box-sizing:border-box;height:32px;min-height:32px;padding:0 14px;border-radius:var(--dsw-radius-md,12px);font-size:13px;line-height:1.5;font-weight:500}
.skm-editor-foot .skm-button:disabled{opacity:.4}
`

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('skillManager', 'en', COPY.en))
        ctx.effect(() => ctx.locale.register('skillManager', 'zh', COPY.zh))
        const translate = ctx.locale.bind('skillManager')
        function SidebarIcon(props) {
          return h(SkillGlyph, { size: props.size || 18, active: Boolean(props.active) })
        }
        function MainPanel(props) {
          return h(Panel, { t: typeof props.t === 'function' ? props.t : translate })
        }
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'skill-manager',
          order: 20,
          label: () => translate('nav'),
          locale: 'skillManager',
        }, SidebarIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'skill-manager',
          locale: 'skillManager',
        }, MainPanel))
      },
    }
  },
})
