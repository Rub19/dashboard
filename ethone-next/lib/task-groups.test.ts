import type { CloudTaskItem } from "@/lib/hooks/useCloudTasks";
import { groupTasks, taskGroup } from "./task-groups";

const now = new Date(2027, 0, 2, 20);
const task = (id: string, due?: Date, extra: Partial<CloudTaskItem> = {}): CloudTaskItem => ({ id, title: id, body: "", done: false, data: { dueDate: due?.toISOString(), priority: "medium" }, ...extra });

describe("groupes de tâches", () => {
  it("range selon la date", () => {
    expect(taskGroup(task("a", new Date(2027, 0, 1, 23)), now)).toBe("late");
    expect(taskGroup(task("b", new Date(2027, 0, 2, 1)), now)).toBe("today");
    expect(taskGroup(task("c", new Date(2027, 0, 3)), now)).toBe("later");
    expect(taskGroup(task("d"), now)).toBe("someday");
    expect(taskGroup(task("e", new Date(2026, 0, 1), { done: true }), now)).toBe("done");
  });

  it("met les tâches importantes en premier et filtre la recherche", () => {
    const list = [task("Relire"), task("Valise", undefined, { data: { priority: "high" } })];
    expect(groupTasks(list, now)[0].tasks.map((entry) => entry.id)).toEqual(["Valise", "Relire"]);
    expect(groupTasks(list, now, "rel")).toEqual([{ id: "someday", tasks: [list[0]] }]);
  });
});
