import "@/test/jsdom-setup";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, jest, mock } from "bun:test";
import { ExportDialog } from "@/components/ExportDialog";
import type { Project, Task, WorkLog } from "@/types/jira";

const saveMock = mock();
const writeTextFileMock = mock();
const toastMock = mock();
const fetchJiraMyselfDisplayNameMock = mock();
const getJiraAccountsMock = mock();

mock.module("@tauri-apps/plugin-dialog", () => ({
  save: (...args: unknown[]) => saveMock(...args),
}));

mock.module("@tauri-apps/plugin-fs", () => ({
  writeTextFile: (...args: unknown[]) => writeTextFileMock(...args),
}));

mock.module("@/hooks/use-toast", () => ({
  toast: (...args: unknown[]) => toastMock(...args),
}));

mock.module("@/lib/jira-api", () => ({
  fetchJiraMyselfDisplayName: (...args: unknown[]) => fetchJiraMyselfDisplayNameMock(...args),
}));

mock.module("@/lib/jira-db", () => ({
  getJiraAccounts: () => getJiraAccountsMock(),
}));

mock.module("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? children : null),
  DialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

mock.module("@/components/ui/select", () => ({
  Select: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
  SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const project: Project = {
  id: "proj-account-1-ALPHA",
  orgId: "org-account-1",
  name: "Project Alpha",
  jiraProjectKey: "ALPHA",
  availableStatuses: [],
};

const task: Task = {
  id: "task-account-1-ALPHA-1",
  projectId: project.id,
  jiraTaskId: "ALPHA-1",
  title: "Task Alpha",
  description: null,
  status: "In Progress",
  type: "Task",
  severity: "Medium",
  storyLevel: 2,
  mandays: 1,
  assignee: "Alice",
  refUrl: "https://acme.atlassian.net/browse/ALPHA-1",
  note: "Keep note",
  isSynced: true,
  isDirty: false,
  createdAt: "2026-03-20T10:00:00.000Z",
  updatedAt: "2026-03-21T10:00:00.000Z",
};

const workLogs: WorkLog[] = [
  {
    id: "wl-1",
    taskId: task.id,
    timeSpentMinutes: 60,
    logDate: "2026-01-10",
    comment: null,
    createdAt: "2026-01-10T08:00:00.000Z",
    jiraWorklogId: "1",
  },
  {
    id: "wl-2",
    taskId: task.id,
    timeSpentMinutes: 120,
    logDate: "2026-03-21",
    comment: "Finish work",
    createdAt: "2026-03-21T08:00:00.000Z",
    jiraWorklogId: "2",
  },
];

describe("ExportDialog", () => {
  let container: HTMLDivElement;
  let root: Root;
  let onOpenChange: ReturnType<typeof mock>;

  beforeEach(async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    onOpenChange = mock();

    saveMock.mockResolvedValue("C:\\exports\\jirasync-export-2026-Mar.csv");
    writeTextFileMock.mockResolvedValue(undefined);
    fetchJiraMyselfDisplayNameMock.mockResolvedValue("Alice");
    getJiraAccountsMock.mockReturnValue([
      {
        id: "account-1",
        name: "Acme",
        instanceUrl: "https://acme.atlassian.net",
        email: "alice@acme.test",
        apiToken: "token",
      },
    ]);

    await act(async () => {
      root.render(
        <ExportDialog
          open
          onOpenChange={onOpenChange}
          projects={[project]}
          tasks={[task]}
          workLogs={workLogs}
        />,
      );
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    jest.clearAllMocks();
  });

  it("lists time-tracking months in descending year-month order", () => {
    const content = container.textContent ?? "";

    expect(content).toContain("2026-Mar");
    expect(content).toContain("2026-Jan");
    expect(content.indexOf("2026-Mar")).toBeLessThan(content.indexOf("2026-Jan"));
  });

  it("exports the latest available month by default and does not auto-close the dialog", async () => {
    const saveButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("Save CSV"),
    );

    expect(saveButton).toBeDefined();

    await act(async () => {
      saveButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(saveMock).toHaveBeenCalledWith({
      defaultPath: "jirasync-export-2026-Mar.csv",
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    expect(writeTextFileMock).toHaveBeenCalledWith(
      "C:\\exports\\jirasync-export-2026-Mar.csv",
      expect.stringContaining(
        "FullName,Project,Month,Year,Type,Story Point,Severity,Usage Time (min),Ref URL,Note",
      ),
    );
    expect(writeTextFileMock).toHaveBeenCalledWith(
      "C:\\exports\\jirasync-export-2026-Mar.csv",
      expect.stringContaining(
        "Alice,Project Alpha,Mar,2026,Task,2,Medium,120,https://acme.atlassian.net/browse/ALPHA-1,Keep note",
      ),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it.each([["NA" as const], [null]])(
    "exports an empty Severity when severity is %s",
    async (severity) => {
      await act(async () => {
        root.render(
          <ExportDialog
            open
            onOpenChange={onOpenChange}
            projects={[project]}
            tasks={[{ ...task, severity }]}
            workLogs={workLogs}
          />,
        );
      });

      const saveButton = Array.from(container.querySelectorAll("button")).find((button) =>
        button.textContent?.includes("Save CSV"),
      );
      await act(async () => {
        saveButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });

      const csv: string = writeTextFileMock.mock.calls[0][1];
      expect(csv).toContain("Alice,Project Alpha,Mar,2026,Task,2,,120,");
      expect(csv).not.toContain("NA");
    },
  );

  it("merges multiple worklogs for the same task in the same month into one export row", async () => {
    const multiLogTask: Task = {
      ...task,
      id: "task-account-1-ALPHA-2",
      jiraTaskId: "ALPHA-2",
      title: "Task with multiple logs",
      refUrl: "https://acme.atlassian.net/browse/ALPHA-2",
    };
    const multiWorkLogs: WorkLog[] = [
      {
        id: "wl-multi-1",
        taskId: multiLogTask.id,
        timeSpentMinutes: 90,
        logDate: "2026-03-05",
        comment: null,
        createdAt: "2026-03-05T08:00:00.000Z",
        jiraWorklogId: "10",
      },
      {
        id: "wl-multi-2",
        taskId: multiLogTask.id,
        timeSpentMinutes: 60,
        logDate: "2026-03-12",
        comment: null,
        createdAt: "2026-03-12T08:00:00.000Z",
        jiraWorklogId: "11",
      },
      {
        id: "wl-multi-3",
        taskId: multiLogTask.id,
        timeSpentMinutes: 30,
        logDate: "2026-03-20",
        comment: null,
        createdAt: "2026-03-20T08:00:00.000Z",
        jiraWorklogId: "12",
      },
    ];

    await act(async () => {
      root.render(
        <ExportDialog
          open
          onOpenChange={onOpenChange}
          projects={[project]}
          tasks={[multiLogTask]}
          workLogs={multiWorkLogs}
        />,
      );
    });

    const saveButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("Save CSV"),
    );
    await act(async () => {
      saveButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const csvArg: string = writeTextFileMock.mock.calls[0][1];
    const dataRows = csvArg.split("\n").slice(1); // skip header
    const matchingRows = dataRows.filter((r) => r.includes("ALPHA-2") || r.includes("180"));

    // should produce exactly 1 row with summed time (90+60+30 = 180 min)
    expect(matchingRows).toHaveLength(1);
    expect(matchingRows[0]).toContain("180");
  });

  it("shows total manday prorated to the selected month from time tracking", async () => {
    await act(async () => {
      root.render(
        <ExportDialog
          open
          onOpenChange={onOpenChange}
          projects={[project]}
          tasks={[task]}
          workLogs={workLogs}
        />,
      );
    });

    expect(container.textContent).toContain("Total manday: 5h 20m");
  });
});
