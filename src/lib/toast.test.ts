import { describe, expect, test } from "bun:test";
import { dismissToast, subscribeToasts, toast, type ToastItem } from "@/lib/toast";

describe("toast store", () => {
  test("pushes success and error toasts to subscribers", () => {
    const snapshots: ToastItem[][] = [];
    const unsubscribe = subscribeToasts((items) => snapshots.push(items));

    toast.success("saved");
    toast.error("failed");

    const last = snapshots[snapshots.length - 1];
    expect(last.some((t) => t.kind === "success" && t.message === "saved")).toBe(true);
    expect(last.some((t) => t.kind === "error" && t.message === "failed")).toBe(true);
    unsubscribe();
  });

  test("info and message toasts use the neutral kind", () => {
    let items: ToastItem[] = [];
    const unsubscribe = subscribeToasts((next) => {
      items = next;
    });
    toast.info("heads-up");
    toast.message("requesting");
    expect(items.some((t) => t.kind === "info" && t.message === "heads-up")).toBe(true);
    expect(items.some((t) => t.kind === "info" && t.message === "requesting")).toBe(true);
    unsubscribe();
  });

  test("dismissToast removes only that toast", () => {
    let items: ToastItem[] = [];
    const unsubscribe = subscribeToasts((next) => {
      items = next;
    });

    toast.success("dismiss-me");
    const target = items.find((t) => t.message === "dismiss-me");
    expect(target).toBeDefined();
    dismissToast(target!.id);
    expect(items.some((t) => t.message === "dismiss-me")).toBe(false);
    unsubscribe();
  });

  test("unsubscribed listeners stop receiving toasts", () => {
    let calls = 0;
    const unsubscribe = subscribeToasts(() => {
      calls += 1;
    });
    unsubscribe();
    toast.success("nobody-listening");
    expect(calls).toBe(1); // initial replay only
  });
});
