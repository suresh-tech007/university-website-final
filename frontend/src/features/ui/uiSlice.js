import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    sidebarOpen: false,
    confirm: null, // { title, message, confirmLabel, tone, onConfirm }
  },
  reducers: {
    toggleSidebar(state) { state.sidebarOpen = !state.sidebarOpen; },
    closeSidebar(state) { state.sidebarOpen = false; },
    openConfirm(state, action) { state.confirm = action.payload; },
    closeConfirm(state) { state.confirm = null; },
  },
});

export const { toggleSidebar, closeSidebar, openConfirm, closeConfirm } = uiSlice.actions;
export default uiSlice.reducer;
