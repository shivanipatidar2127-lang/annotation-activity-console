import { configureStore } from "@reduxjs/toolkit";
import tasksReducer from "@/features/tasks/slice/tasksSlice";
import summaryReducer from "@/features/tasks/slice/summarySlice";

export const store = configureStore({
  reducer: {
    tasks: tasksReducer,
    summary: summaryReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
