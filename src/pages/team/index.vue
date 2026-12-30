<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Mail, Pencil, Plus, Search, Trash2, Users } from '@lucide/vue'
import {
  Button as AButton, Empty as AEmpty, Form as AForm, FormItem as AFormItem, Input as AInput,
} from 'ant-design-vue'
import { GlassCard, Modal, Select } from '@mistora/ui'
import { memberRoles, useTeamStore, type Member, type MemberRole } from '@/stores/team'
import PageHeading from '../shared/PageHeading.vue'
import StatusBadge from '../shared/StatusBadge.vue'

const team = useTeamStore()
const keyword = ref('')
const editorOpen = ref(false)
const editingId = ref<number>()
const memberToRemove = ref<Member>()
const feedback = ref('')
const saveError = ref('')
const draft = reactive<Omit<Member, 'id'>>({ name: '', email: '', role: '访客' })
const errors = reactive({ name: '', email: '' })
const visibleMembers = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  return team.members.filter(member =>
    !query || [member.name, member.email, member.role].some(value => value.toLowerCase().includes(query)),
  )
})
const counts = computed(() => Object.fromEntries(memberRoles.map(({ value }) => [
  value, team.members.filter(member => member.role === value).length,
])))

function openEditor(member?: Member) {
  editingId.value = member?.id
  Object.assign(draft, { name: member?.name ?? '', email: member?.email ?? '', role: member?.role ?? '访客' })
  Object.assign(errors, { name: '', email: '' })
  saveError.value = ''
  editorOpen.value = true
}

function saveMember() {
  const name = draft.name.trim()
  const email = draft.email.trim()
  errors.name = !name || name.length > 24 ? '请输入 1 至 24 个字符的姓名。' : ''
  errors.email = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120
    ? '请输入有效的邮箱地址。'
    : team.members.some(member => member.id !== editingId.value && member.email.toLowerCase() === email.toLowerCase())
      ? '该邮箱已在成员名单中。' : ''
  if (errors.name || errors.email) return
  saveError.value = ''
  try {
    team.save({ id: editingId.value, name, email, role: draft.role })
    feedback.value = editingId.value === undefined ? `已添加成员 ${name}` : `已更新成员 ${name}`
    editorOpen.value = false
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : '未能保存成员，请重试。'
    feedback.value = saveError.value
  }
}

function removeMember() {
  const member = memberToRemove.value
  if (!member) return
  team.remove(member.id)
  feedback.value = `已移除成员 ${member.name}`
  memberToRemove.value = undefined
}

const roleTone = (role: MemberRole) => role === '管理员' ? 'blue' : 'neutral'
</script>

<template>
  <section class="workspace-page">
    <PageHeading section="团队协作" title="成员管理" description="维护演示名单。角色名称与侧栏的演示身份一致，修改名单不会改变当前登录身份。">
      <template #actions>
        <a-button type="primary" @click="openEditor()"><span class="button-icon"><Plus />添加成员</span></a-button>
      </template>
    </PageHeading>
    <div class="team-grid">
      <GlassCard class="panel panel-pad">
        <div class="panel-header member-head">
          <div><h2>成员名单 <span class="member-count">{{ team.members.length }}</span></h2><p>这是演示名单，变更只在当前页面中生效。</p></div>
          <a-input v-model:value="keyword" class="member-search" aria-label="搜索成员" placeholder="搜索姓名、邮箱或角色" allow-clear>
            <template #prefix><Search :size="15" /></template>
          </a-input>
        </div>
        <p class="feedback" aria-live="polite">{{ feedback }}</p>
        <ul v-if="visibleMembers.length" class="member-list">
          <li v-for="member in visibleMembers" :key="member.id" class="member-row">
            <div class="member-avatar" :data-tone="roleTone(member.role)" aria-hidden="true">{{ member.name.slice(0, 1) }}</div>
            <div class="identity">
              <strong>{{ member.name }}</strong>
              <span><Mail :size="12" />{{ member.email }}</span>
            </div>
            <StatusBadge class="member-role" :tone="roleTone(member.role)">{{ member.role }}</StatusBadge>
            <div class="member-actions">
              <a-button type="text" :aria-label="`编辑 ${member.name}`" title="编辑成员" @click="openEditor(member)">
                <template #icon><Pencil :size="16" /></template>
              </a-button>
              <a-button type="text" danger :aria-label="`移除 ${member.name}`" title="移除成员" @click="memberToRemove = member">
                <template #icon><Trash2 :size="16" /></template>
              </a-button>
            </div>
          </li>
        </ul>
        <a-empty v-else class="team-empty" :description="keyword ? '没有匹配的成员' : '还没有成员'">
          <a-button v-if="keyword" @click="keyword = ''">清空搜索</a-button>
          <a-button v-else type="primary" @click="openEditor()">添加成员</a-button>
        </a-empty>
      </GlassCard>
      <GlassCard class="panel panel-pad roles">
        <span class="role-icon"><Users :size="18" :stroke-width="1.7" /></span>
        <div class="panel-header"><div><h2>角色分布</h2><p>按当前演示名单统计。</p></div></div>
        <dl class="role-list">
          <div v-for="role in memberRoles" :key="role.value">
            <dt>{{ role.label }}<small>{{ role.detail }}</small></dt>
            <dd>{{ counts[role.value] }} 人</dd>
          </div>
        </dl>
      </GlassCard>
    </div>

    <Modal v-model:open="editorOpen" :title="editingId === undefined ? '添加成员' : '编辑成员'" :footer="null" :width="440" get-container=".mist-root">
      <a-form class="member-form" :model="draft" layout="vertical" novalidate @finish="saveMember">
        <a-form-item label="姓名" html-for="member-name" :help="errors.name" :validate-status="errors.name ? 'error' : undefined" required>
          <a-input id="member-name" v-model:value="draft.name" placeholder="例如：沈知遥" :maxlength="24" autocomplete="name" />
        </a-form-item>
        <a-form-item label="邮箱" html-for="member-email" :help="errors.email" :validate-status="errors.email ? 'error' : undefined" required>
          <a-input id="member-email" v-model:value="draft.email" type="email" placeholder="name@example.com" :maxlength="120" autocomplete="email" />
        </a-form-item>
        <a-form-item label="角色" html-for="member-role" required>
          <Select id="member-role" v-model:value="draft.role" :options="memberRoles.map(role => ({ value: role.value, label: role.label }))" />
        </a-form-item>
        <p v-if="saveError" class="feedback" role="alert">{{ saveError }}</p>
        <div class="drawer-foot">
          <a-button @click="editorOpen = false">取消</a-button>
          <a-button type="primary" html-type="submit">保存成员</a-button>
        </div>
      </a-form>
    </Modal>
    <Modal :open="Boolean(memberToRemove)" title="移除成员" ok-text="移除" cancel-text="取消" :ok-button-props="{ danger: true }" get-container=".mist-root" @ok="removeMember" @cancel="memberToRemove = undefined">
      <p>确定从名单移除「{{ memberToRemove?.name }}」？之后仍可重新添加该成员。</p>
    </Modal>
  </section>
</template>

<style scoped lang="scss" src="../shared/pages.scss"></style>
<style scoped lang="scss">
@use '../../styles/breakpoints' as bp;
@use '../../styles/mixins';

.team-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(224px, .38fr);
  gap: 14px;
  align-items: start;
}

.member-head {
  align-items: center;

  h2 {
    @include mixins.centered-row(8px);
  }
}

.member-count {
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 99px;
  background: var(--mist-soft);
  color: var(--mist-muted);
}

.member-search {
  width: min(100%, 226px);
}

.member-list {
  list-style: none;
  margin: 15px 0 0;
  padding: 0;
}

.member-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) max-content auto;
  gap: 12px;
  align-items: center;
  border-top: 1px solid var(--mist-border);
  padding: 13px 0;

  &:last-child {
    padding-bottom: 2px;
  }
}

.member-avatar {
  width: 38px;
  height: 38px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  font-size: 15px;
  font-weight: 700;
  --avatar: #8995b7;
  background: linear-gradient(150deg, color-mix(in srgb, var(--avatar) 34%, transparent), color-mix(in srgb, var(--avatar) 10%, transparent));
  color: var(--mist-text);

  &[data-tone="green"] {
    --avatar: #36b99c;
  }

  &[data-tone="blue"] {
    --avatar: var(--mist-accent);
  }
}

.identity {
  display: grid;
  gap: 3px;
  min-width: 0;

  strong {
    font-size: 14px;
  }

  span {
    display: flex;
    gap: 5px;
    align-items: center;
    color: var(--mist-muted);
    font-size: 12px;
    overflow-wrap: anywhere;
  }

  svg {
    flex: none;
  }
}

.member-actions {
  display: flex;

  :deep(button) {
    display: inline-grid;
    place-items: center;
  }
}

.roles .panel-header {
  margin-top: 12px;
}

.role-icon {
  display: grid;
  place-items: center;
  width: 37px;
  height: 37px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--mist-accent) 14%, transparent);
  color: var(--mist-accent);
}

.role-list {
  margin: 12px 0 0;

  > div {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 11px 0;
    border-top: 1px solid var(--mist-border);

    &:last-child {
      padding-bottom: 0;
    }
  }

  dt {
    font-size: 13px;
    font-weight: 650;
  }

  small {
    display: block;
    color: var(--mist-muted);
    font-size: 11px;
    font-weight: 400;
    margin-top: 2px;
  }

  dd {
    margin: 0;
    color: var(--mist-muted);
    white-space: nowrap;
    font-size: 12px;
  }
}

.feedback {
  font-size: 12px;
  color: var(--mist-muted);
  margin: 8px 0 0;

  &:empty {
    margin: 0;
  }
}

.member-form {
  padding-top: 13px;
}

.team-empty {
  margin: 30px 0;
}

@media (max-width: bp.$team-stack-max) {
  .team-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: bp.$team-member-max) {
  .member-search {
    width: 100%;
  }

  .member-row {
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 7px 9px;
  }

  .member-role {
    grid-column: 2;
    grid-row: 2;
    justify-self: start;
  }

  .member-actions {
    grid-column: 3;
    grid-row: 1 / 3;
    align-self: center;
  }
}
</style>
