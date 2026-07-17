import { create } from 'zustand';

interface GymStore {
  dateRange: 'today' | 'week' | 'month' | 'custom';
  setDateRange: (range: 'today' | 'week' | 'month' | 'custom') => void;
}

export const useGymStore = create<GymStore>((set) => ({
  dateRange: 'month',
  setDateRange: (range) => set({ dateRange: range }),
}));
