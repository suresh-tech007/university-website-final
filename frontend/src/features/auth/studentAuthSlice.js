import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../../services/api.js';

export const bootstrapStudent = createAsyncThunk('studentAuth/bootstrap', async () => {
  try {
    const { data } = await api.get('/student/me');
    return data.data.student;
  } catch {
    return null;
  }
});

export const loginStudent = createAsyncThunk('studentAuth/login', async (credentials, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/student/login', credentials);
    return data.data.student;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Sign in failed');
  }
});

export const logoutStudent = createAsyncThunk('studentAuth/logout', async () => {
  try {
    await api.post('/student/logout');
  } catch {
    // ignore
  }
  return null;
});

const studentAuthSlice = createSlice({
  name: 'studentAuth',
  initialState: { student: null, status: 'loading' },
  reducers: {
    setStudent(state, action) {
      state.student = action.payload;
      state.status = action.payload ? 'authenticated' : 'guest';
    },
    studentSessionExpired(state) {
      state.student = null;
      state.status = 'guest';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapStudent.fulfilled, (state, action) => {
        state.student = action.payload;
        state.status = action.payload ? 'authenticated' : 'guest';
      })
      .addCase(bootstrapStudent.rejected, (state) => { state.student = null; state.status = 'guest'; })
      .addCase(loginStudent.fulfilled, (state, action) => {
        state.student = action.payload;
        state.status = 'authenticated';
      })
      .addCase(logoutStudent.fulfilled, (state) => { state.student = null; state.status = 'guest'; })
      .addCase(logoutStudent.rejected, (state) => { state.student = null; state.status = 'guest'; });
  },
});

export const { setStudent, studentSessionExpired } = studentAuthSlice.actions;
export const selectStudent = (state) => state.studentAuth.student;
export default studentAuthSlice.reducer;
