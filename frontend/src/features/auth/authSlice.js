import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../../services/api.js';

export const bootstrapAdmin = createAsyncThunk('auth/bootstrap', async () => {
  try {
    const { data } = await api.get('/auth/me');
    return data.data.user;
  } catch {
    return null;
  }
});

export const loginAdmin = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/auth/login', credentials);
    return data.data.user;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Sign in failed');
  }
});

export const logoutAdmin = createAsyncThunk('auth/logout', async () => {
  try {
    await api.post('/auth/logout');
  } catch {
    // ignore network errors on logout
  }
  return null;
});

const initialState = {
  user: null,
  status: 'loading', // loading | authenticated | guest
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
      state.status = action.payload ? 'authenticated' : 'guest';
    },
    adminSessionExpired(state) {
      state.user = null;
      state.status = 'guest';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAdmin.pending, (state) => { state.status = 'loading'; })
      .addCase(bootstrapAdmin.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = action.payload ? 'authenticated' : 'guest';
      })
      .addCase(bootstrapAdmin.rejected, (state) => { state.user = null; state.status = 'guest'; })
      .addCase(loginAdmin.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
      })
      .addCase(logoutAdmin.fulfilled, (state) => {
        state.user = null;
        state.status = 'guest';
      })
      .addCase(logoutAdmin.rejected, (state) => {
        state.user = null;
        state.status = 'guest';
      });
  },
});

export const { setUser, adminSessionExpired } = authSlice.actions;
export const selectAuth = (state) => state.auth;
export const selectUser = (state) => state.auth.user;
export const can = (permissions) => (state) => {
  const granted = state.auth.user?.permissions || [];
  return permissions.every((p) => granted.includes(p));
};
export default authSlice.reducer;
