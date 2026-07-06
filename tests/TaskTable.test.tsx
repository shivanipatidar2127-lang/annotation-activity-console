import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import tasksReducer from "@/features/tasks/slice/tasksSlice";
import summaryReducer from "@/features/tasks/slice/summarySlice";
import { TaskFilters } from "@/features/tasks/components/TaskFilters";
import { TaskTable } from "@/features/tasks/components/TaskTable";
import type { Task } from "@/features/tasks/types/task";
import type { RootState } from "@/store";

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: "t1",
    title: "Task 1",
    type: "image",
    status: "todo",
    rawStatus: "todo",
    assignee: null,
    annotationCount: 0,
    updatedAt: Date.now(),
    meta: {},
    ...overrides,
  } as Task;
}

function renderWithStore(tasks: Task[]) {
  const preloadedState: RootState = {
    tasks: {
      ids: tasks.map((t) => t.id),
      entities: Object.fromEntries(tasks.map((t) => [t.id, t])),
      status: "succeeded",
      error: null,
      page: 1,
      pageSize: 20,
      total: tasks.length,
      wsStatus: "open",
      selectedTaskId: null,
      dataSource: "network",
      isRevalidating: false,
      cachedAt: Date.now(),
      filters: { search: "", type: "all", status: "all", sortBy: "updatedAt", sortDir: "desc" },
    },
    summary: { byTaskId: {} },
  } as unknown as RootState;

  const store = configureStore({
    reducer: { tasks: tasksReducer, summary: summaryReducer },
    preloadedState,
  });

  render(
    <Provider store={store}>
      <TaskFilters />
      <TaskTable />
    </Provider>,
  );

  return store;
}

describe("Task list filtering (RTL interaction)", () => {
  it("shows every loaded task before any filter is applied", () => {
    renderWithStore([
      makeTask({ id: "t1", title: "Annotate street photo", type: "image" }),
      makeTask({ id: "t2", title: "Transcribe interview", type: "audio" }),
      makeTask({ id: "t3", title: "Label sentiment", type: "text" }),
    ]);

    expect(screen.getByText("Annotate street photo")).toBeInTheDocument();
    expect(screen.getByText("Transcribe interview")).toBeInTheDocument();
    expect(screen.getByText("Label sentiment")).toBeInTheDocument();
  });

  it("updates the visible rows when the user types into search", async () => {
    const user = userEvent.setup();
    renderWithStore([
      makeTask({ id: "t1", title: "Annotate street photo", type: "image" }),
      makeTask({ id: "t2", title: "Transcribe interview", type: "audio" }),
      makeTask({ id: "t3", title: "Label sentiment", type: "text" }),
    ]);

    await user.type(screen.getByLabelText("Search tasks"), "interview");

    expect(screen.getByText("Transcribe interview")).toBeInTheDocument();
    expect(screen.queryByText("Annotate street photo")).not.toBeInTheDocument();
    expect(screen.queryByText("Label sentiment")).not.toBeInTheDocument();
  });

  it("updates the visible rows when the user changes the type filter", async () => {
    const user = userEvent.setup();
    renderWithStore([
      makeTask({ id: "t1", title: "Annotate street photo", type: "image" }),
      makeTask({ id: "t2", title: "Transcribe interview", type: "audio" }),
      makeTask({ id: "t3", title: "Label sentiment", type: "text" }),
    ]);

    await user.selectOptions(screen.getByLabelText("Filter by type"), "text");

    expect(screen.getByText("Label sentiment")).toBeInTheDocument();
    expect(screen.queryByText("Annotate street photo")).not.toBeInTheDocument();
    expect(screen.queryByText("Transcribe interview")).not.toBeInTheDocument();
  });

  it("shows a dedicated empty state when filters match nothing, without hiding the rest of the app", async () => {
    const user = userEvent.setup();
    renderWithStore([makeTask({ id: "t1", title: "Annotate street photo", type: "image" })]);

    await user.type(screen.getByLabelText("Search tasks"), "no such task");

    expect(screen.getByText("No tasks match your filters")).toBeInTheDocument();
  });
});
