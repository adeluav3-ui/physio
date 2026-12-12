"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Below 1024px admin tables are shown as stacked cards (see .admin-main table in
 * rehab360.css). Each cell needs its column name to show as a label, so this copies
 * every table's header text onto its cells as data-label, and keeps doing so when
 * rows change (filters, paging, client-side updates).
 */
export function AdminTableLabels() {
    const pathname = usePathname();
    useEffect(() => {
        const root = document.querySelector(".admin-main");
        if (!root) return;
        const label = () => {
            root.querySelectorAll("table").forEach(table => {
                const heads = Array.from(table.querySelectorAll("thead th")).map(th => (th.textContent ?? "").trim());
                if (heads.length === 0) return;
                table.classList.add("adm-cards");
                table.querySelectorAll("tbody tr").forEach(tr => {
                    let col = 0;
                    Array.from(tr.children).forEach(cell => {
                        const want = heads[col] ?? "";
                        if (cell.getAttribute("data-label") !== want) cell.setAttribute("data-label", want);
                        col += Number(cell.getAttribute("colspan") ?? 1);
                    });
                });
            });
        };
        label();
        const obs = new MutationObserver(label);
        obs.observe(root, { childList: true, subtree: true });
        return () => obs.disconnect();
    }, [pathname]);
    return null;
}
