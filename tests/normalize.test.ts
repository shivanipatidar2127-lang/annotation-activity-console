import {
  normalizeAnnotationCount,
  normalizeAssignee,
  normalizeStatus,
  normalizeTask,
  normalizeTasksResponse,
  normalizeTimestamp,
} from "@/features/tasks/utils/normalize";

describe("normalizeStatus", () => {
  it("folds every casing/spelling variant the mock sends into the canonical enum", () => {
    expect(normalizeStatus("in_progress").status).toBe("in_progress");
    expect(normalizeStatus("InProgress").status).toBe("in_progress");
    expect(normalizeStatus("done").status).toBe("done");
    expect(normalizeStatus("QA").status).toBe("qa");
    expect(normalizeStatus("todo").status).toBe("todo");
    expect(normalizeStatus("BLOCKED").status).toBe("blocked");
  });

  it("maps unrecognized values to 'unknown' while keeping the raw string", () => {
    const result = normalizeStatus("archived");
    expect(result.status).toBe("unknown");
    expect(result.rawStatus).toBe("archived");
  });

  it("never throws on non-string input", () => {
    expect(normalizeStatus(null).status).toBe("unknown");
    expect(normalizeStatus(undefined).status).toBe("unknown");
    expect(normalizeStatus(42).status).toBe("unknown");
  });
});

describe("normalizeAssignee", () => {
  it("passes through a well-formed assignee", () => {
    expect(normalizeAssignee({ id: "u1", name: "Asha" })).toEqual({ id: "u1", name: "Asha" });
  });

  it("normalizes null/undefined to null (unassigned)", () => {
    expect(normalizeAssignee(null)).toBeNull();
    expect(normalizeAssignee(undefined)).toBeNull();
  });

  it("normalizes malformed objects to null instead of throwing", () => {
    expect(normalizeAssignee({ id: "u1" })).toBeNull();
    expect(normalizeAssignee("u1")).toBeNull();
    expect(normalizeAssignee(42)).toBeNull();
  });
});

describe("normalizeAnnotationCount", () => {
  it("passes through numbers", () => {
    expect(normalizeAnnotationCount(5)).toBe(5);
  });

  it("coerces numeric strings", () => {
    expect(normalizeAnnotationCount("7")).toBe(7);
  });

  it("defaults unparsable values to 0", () => {
    expect(normalizeAnnotationCount("not-a-number")).toBe(0);
    expect(normalizeAnnotationCount(null)).toBe(0);
    expect(normalizeAnnotationCount(undefined)).toBe(0);
  });
});

describe("normalizeTimestamp", () => {
  it("passes through epoch-ms numbers", () => {
    expect(normalizeTimestamp(1719600000000)).toBe(1719600000000);
  });

  it("parses ISO strings to the same epoch value", () => {
    expect(normalizeTimestamp("2024-06-28T16:00:00.000Z")).toBe(Date.parse("2024-06-28T16:00:00.000Z"));
  });

  it("falls back to 0 for garbage input, never crashing", () => {
    expect(normalizeTimestamp("not-a-date")).toBe(0);
    expect(normalizeTimestamp(null)).toBe(0);
    expect(normalizeTimestamp(undefined)).toBe(0);
  });
});

describe("normalizeTask", () => {
  it("builds a clean Task from a fully well-formed payload", () => {
    const task = normalizeTask({
      id: "t1",
      title: "Task 1",
      type: "image",
      status: "InProgress",
      assignee: { id: "u2", name: "Ben" },
      annotationCount: "3",
      updatedAt: 1719600037000,
      meta: { priority: "high" },
    });

    expect(task).toEqual({
      id: "t1",
      title: "Task 1",
      type: "image",
      status: "in_progress",
      rawStatus: "InProgress",
      assignee: { id: "u2", name: "Ben" },
      annotationCount: 3,
      updatedAt: 1719600037000,
      meta: { priority: "high" },
    });
  });

  it("models an unrecognized type as 'unknown' while preserving the original string", () => {
    const task = normalizeTask({ id: "t11", title: "Task 11", type: "video", status: "done" });
    expect(task.type).toBe("unknown");
    if (task.type === "unknown") {
      expect(task.rawType).toBe("video");
    }
  });

  it("handles a null assignee without crashing", () => {
    const task = normalizeTask({ id: "t3", title: "Task 3", type: "text", status: "todo", assignee: null });
    expect(task.assignee).toBeNull();
  });

  it("never throws on completely garbage input and never drops the record", () => {
    expect(() => normalizeTask(null)).not.toThrow();
    expect(() => normalizeTask(undefined)).not.toThrow();
    expect(() => normalizeTask("not an object")).not.toThrow();
    expect(() => normalizeTask(42)).not.toThrow();

    const task = normalizeTask({});
    expect(task.id).toMatch(/^unknown-id-/);
    expect(task.title).toBe("Untitled task");
    expect(task.status).toBe("unknown");
    expect(task.type).toBe("unknown");
  });
});

describe("normalizeTasksResponse", () => {
  it("normalizes the paginated envelope and every item inside it", () => {
    const response = normalizeTasksResponse({
      page: 1,
      pageSize: 2,
      total: 137,
      items: [
        { id: "t1", title: "Task 1", type: "audio", status: "InProgress", assignee: { id: "u2", name: "Ben" }, annotationCount: 1, updatedAt: 1719600037000, meta: {} },
        { id: "t2", title: "Task 2", type: "text", status: "done", assignee: null, annotationCount: "2", updatedAt: "2024-06-28T18:41:14.000Z", meta: {} },
      ],
    });

    expect(response.page).toBe(1);
    expect(response.total).toBe(137);
    expect(response.items).toHaveLength(2);
    expect(response.items[1].annotationCount).toBe(2);
  });

  it("degrades gracefully when the envelope itself is malformed", () => {
    const response = normalizeTasksResponse(null);
    expect(response).toEqual({ page: 1, pageSize: 20, total: 0, items: [] });
  });
});
