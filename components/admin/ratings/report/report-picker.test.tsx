// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Users } from "lucide-react";
import { afterEach, expect, it, vi } from "vitest";
import { ReportPicker } from "./report-picker";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const groups = [
  { value: "all", label: "Все группы" },
  { value: "1", label: "Группа 1" },
  { value: "2", label: "Группа 2" },
];

function setup(options = groups, placeholder?: string) {
  const onChange = vi.fn();
  render(<ReportPicker label="Фильтр по группе" options={options} icon={Users}
    value="1" onChange={onChange} placeholder={placeholder} />);
  const trigger = screen.getByLabelText("Фильтр по группе");
  return { trigger, onChange };
}

it("supports a listbox without search, keyboard selection, and focus return", () => {
  const { trigger, onChange } = setup();
  expect(trigger.dataset.filtered).toBe("true");
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  const list = screen.getByRole("listbox");
  expect(document.activeElement).toBe(list);
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(list.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { selected: true }).id);
  fireEvent.keyDown(list, { key: "ArrowDown" });
  fireEvent.keyDown(list, { key: "Enter" });
  expect(onChange).toHaveBeenCalledWith("2");
  expect(document.activeElement).toBe(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "Все группы" }));
  expect(onChange).toHaveBeenLastCalledWith("all");
});

it("searches long labels, ignores empty results, and resets after Escape or outside press", () => {
  const options = [...groups, ...Array.from({ length: 40 }, (_, i) => ({
    value: String(i + 3), label: `Образовательный центр «Берёзка» №${i + 1}`,
  }))];
  const { trigger, onChange } = setup(options);
  fireEvent.click(trigger);
  const input = screen.getByRole("combobox");
  expect(document.activeElement).toBe(input);
  fireEvent.change(input, { target: { value: "школа" } });
  expect(screen.getByRole("status").textContent).toBe("Ничего не найдено");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: " БЕРЕЗКА» №40 " } });
  expect(screen.getAllByRole("option")).toHaveLength(1);
  fireEvent.keyDown(input, { key: "Escape" });
  expect(document.activeElement).toBe(trigger);
  expect(screen.queryByRole("listbox")).toBeNull();
  fireEvent.click(trigger);
  expect(screen.getAllByRole("option")).toHaveLength(options.length);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("listbox")).toBeNull();
  fireEvent.click(trigger);
  const nextInput = screen.getByRole("combobox");
  fireEvent.change(nextInput, { target: { value: "№40" } });
  fireEvent.keyDown(nextInput, { key: "Enter" });
  expect(onChange).toHaveBeenCalledWith("42");
});

it("allows jumping to the same section repeatedly with a static caption", () => {
  const { trigger, onChange } = setup(groups, "К разделу");
  for (let i = 0; i < 2; i++) {
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: "Группа 1" }));
    expect(trigger.textContent).toBe("К разделу");
    expect(trigger.dataset.filtered).toBe("false");
  }
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenLastCalledWith("1");
});

it("keeps the menu inside a 390px viewport and moves it above a low trigger", () => {
  vi.stubGlobal("innerWidth", 390);
  vi.stubGlobal("innerHeight", 600);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(128);
  const { trigger } = setup();
  vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue(new DOMRect(276, 525, 106, 40));
  fireEvent.click(trigger);
  const menu = screen.getByRole("listbox").parentElement!;
  expect(parseFloat(menu.style.left) + parseFloat(menu.style.width)).toBeLessThanOrEqual(382);
  expect(parseFloat(menu.style.top) + menu.offsetHeight).toBeLessThan(525);
});
