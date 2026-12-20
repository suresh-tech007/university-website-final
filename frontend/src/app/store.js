import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice.js';
import studentAuthReducer from '../features/auth/studentAuthSlice.js';
import uiReducer from '../features/ui/uiSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    studentAuth: studentAuthReducer,
    ui: uiReducer,
  },
  devTools: import.meta.env.DEV,
});

export default store;
