"use client";

import { TextInput } from "@/components/ui/TextInput";
import { Select } from "@/components/ui/Select";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectFilters } from "../selectors/tasksSelectors";
import {
  setSearchFilter,
  setSort,
  setStatusFilter,
  setTypeFilter,
  type SortDirection,
  type TasksSortBy,
} from "../slice/tasksSlice";
import { TASK_STATUSES, TASK_TYPES } from "../types/task";
import { STATUS_LABEL, TYPE_LABEL } from "../utils/labels";

const SORT_OPTIONS: Array<{ value: string; label: string; sortBy: TasksSortBy; sortDir: SortDirection }> = [
  { value: "updatedAt-desc", label: "Recently updated", sortBy: "updatedAt", sortDir: "desc" },
  { value: "updatedAt-asc", label: "Least recently updated", sortBy: "updatedAt", sortDir: "asc" },
  { value: "title-asc", label: "Title (A → Z)", sortBy: "title", sortDir: "asc" },
  { value: "title-desc", label: "Title (Z → A)", sortBy: "title", sortDir: "desc" },
];

export function TaskFilters() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectFilters);
  const sortValue = `${filters.sortBy}-${filters.sortDir}`;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
      <div className="min-w-[200px] flex-1">
        <TextInput
          value={filters.search}
          onChange={(e) => dispatch(setSearchFilter(e.target.value))}
          placeholder="Search by title or id…"
          aria-label="Search tasks"
        />
      </div>

      <Select
        aria-label="Filter by type"
        value={filters.type}
        onChange={(e) => dispatch(setTypeFilter(e.target.value as typeof filters.type))}
      >
        <option value="all">All types</option>
        {TASK_TYPES.map((type) => (
          <option key={type} value={type}>
            {TYPE_LABEL[type]}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filter by status"
        value={filters.status}
        onChange={(e) => dispatch(setStatusFilter(e.target.value as typeof filters.status))}
      >
        <option value="all">All statuses</option>
        {TASK_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABEL[status]}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Sort tasks"
        value={sortValue}
        onChange={(e) => {
          const option = SORT_OPTIONS.find((o) => o.value === e.target.value);
          if (option) dispatch(setSort({ sortBy: option.sortBy, sortDir: option.sortDir }));
        }}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
