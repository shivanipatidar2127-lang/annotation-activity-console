import { render, screen } from "@testing-library/react";
import { TaskTicker } from "../buggy/TaskTicker";

describe("TaskTicker (regression tests for the Part 2 bug fixes)", () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it("does not fetch on mount when nothing is selected yet (bug B1: fetching /api/tasks/null)", () => {
    render(<TaskTicker apiBase="http://localhost:4000" />);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("renders an empty list without crashing when there is no data yet", () => {
    render(<TaskTicker apiBase="http://localhost:4000" />);
    expect(screen.getByRole("list")).toBeEmptyDOMElement();
  });
});
