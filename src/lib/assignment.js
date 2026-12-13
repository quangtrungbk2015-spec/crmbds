export const canManage = (record, user) => !record || !!user && (
  (!!user.id && record.created_by_id === user.id) || (!!user.email && record.created_by === user.email)
);

export function assignmentFor(member) {
  return {
    assignee_member_id: member?.id || '',
    assignee_user_id: member?.user_id || '',
    assignee_name: member?.name || '',
  };
}

export const TASK_STATUSES = { todo: 'Chưa làm', doing: 'Đang làm', done: 'Hoàn thành' };
