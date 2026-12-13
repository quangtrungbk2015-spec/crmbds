import { useEntityList } from './useEntityList';
export function useAppointments() {
  const { records, mutate, ...state } = useEntityList('Appointment', 'start_time');
  return { ...state, appointments: records,
    createAppointment: payload => mutate('create', payload),
    updateAppointment: (id, payload) => mutate('update', id, payload),
    deleteAppointment: id => mutate('delete', id),
    
  };
}
