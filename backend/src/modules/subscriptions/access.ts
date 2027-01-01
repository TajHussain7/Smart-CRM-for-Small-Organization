import { Workspace } from "../workspaces/workspace.model";
import { NotFoundError } from "../../common/errors";
import { access } from "./policy";

export async function workspaceAccess(id: string) {
  const workspace = await Workspace.findById(id).lean();
  if (!workspace) throw new NotFoundError("Workspace not found.");
  return access(workspace);
}

export function allowedModules(rights: ReturnType<typeof access>) {
  return (["school", "gym", "barber"] as const).filter(name => rights[name]);
}
