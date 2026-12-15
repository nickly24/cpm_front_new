import { domain } from "./client";

export const foldersEnabled = process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_CPM_TEST_FOLDERS === "1";
export interface Folder { id: string; title: string; color: number; count: number; direction_id: number }
export interface Navigation {
  revision: number;
  directions: { id: number; count: number }[];
  folders: Folder[];
}
export interface FolderQuery { folders?: boolean; folderId?: string }
export function folderParams(query: URLSearchParams, options: FolderQuery) {
  if (!options.folders) return;
  query.set("folders", "1");
  if (options.folderId) query.set("folder_id", options.folderId);
}
export interface Change {
  action: "create" | "edit" | "move" | "delete";
  folder_id?: string;
  test_ids?: string[];
  color?: number;
  title?: string;
}
export function changeFolder(direction_id: number, revision: number, change: Change) {
  return domain<{revision:number}>("/tests/folders", {
    method: "PUT", body: JSON.stringify({direction_id, revision, ...change}),
  });
}
