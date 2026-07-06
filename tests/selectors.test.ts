import { selectFilteredSortedTasks, selectTasksMeta } from "@/features/tasks/selectors/tasksSelectors";
import type { RootState } from "@/store";
import type { Task } from "@/features/tasks/types/task";

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: "t1",
    title: "Task 1",
    type: "image",
    status: "todo",
    rawStatus: "todo",
    assignee: null,
    annotationCount: 0,
    updatedAt: 1000,
    meta: {},
    ...overrides,
  } as Task;
}

function makeState(tasks: Task[], filters?: Partial<RootState["tasks"]["filters"]>): RootState {
  return {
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
      cachedAt: null,
      filters: {
        search: "",
        type: "all",
        status: "all",
        sortBy: "updatedAt",
        sortDir: "desc",
        ...filters,
      },
    },
    summary: { byTaskId: {} },
  } as unknown as RootState;
}

describe("selectFilteredSortedTasks", () => {
  const tasks = [
    makeTask({ id: "t1", title: "Alpha image", type: "image", status: "todo", updatedAt: 100 }),
    makeTask({ id: "t2", title: "Beta audio", type: "audio", status: "done", updatedAt: 300 }),
    makeTask({ id: "t3", title: "Gamma text", type: "text", status: "in_progress", updatedAt: 200 }),
  ];

  it("sorts by updatedAt descending by default", () => {
    const state = makeState(tasks);
    const result = selectFilteredSortedTasks(state);
    expect(result.map((t) => t.id)).toEqual(["t2", "t3", "t1"]);
  });

  it("filters by type", () => {
    const state = makeState(tasks, { type: "audio" });
    const result = selectFilteredSortedTasks(state);
    expect(result.map((t) => t.id)).toEqual(["t2"]);
  });

  it("filters by status", () => {
    const state = makeState(tasks, { status: "done" });
    const result = selectFilteredSortedTasks(state);
    expect(result.map((t) => t.id)).toEqual(["t2"]);
  });

  it("filters by case-insensitive search on title", () => {
    const state = makeState(tasks, { search: "gamma" });
    const result = selectFilteredSortedTasks(state);
    expect(result.map((t) => t.id)).toEqual(["t3"]);
  });

  it("combines filters and sort together", () => {
    const state = makeState(tasks, { sortBy: "title", sortDir: "asc" });
    const result = selectFilteredSortedTasks(state);
    expect(result.map((t) => t.title)).toEqual(["Alpha image", "Beta audio", "Gamma text"]);
  });

  it("returns an empty array (not an error) when no task matches", () => {
    const state = makeState(tasks, { search: "does-not-exist" });
    expect(selectFilteredSortedTasks(state)).toEqual([]);
  });
});

describe("selectTasksMeta", () => {
  it("reports whether more pages exist on the server", () => {
    const tasks = [makeTask({ id: "t1" }), makeTask({ id: "t2" })];
    const state = makeState(tasks);
    state.tasks.total = 137;
    expect(selectTasksMeta(state)).toEqual({ page: 1, pageSize: 20, total: 137, loadedCount: 2, hasMore: true });
  });
});
