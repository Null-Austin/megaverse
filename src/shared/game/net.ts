import { ReplicatedStorage, RunService } from "@rbxts/services";

// server makes these, client waits for them
function get<T extends keyof CreatableInstances>(parent: Instance, name: string, className: T): CreatableInstances[T] {
  if (RunService.IsServer()) {
    let found = parent.FindFirstChild(name) as CreatableInstances[T] | undefined;
    if (!found) {
      found = new Instance(className);
      found.Name = name;
      found.Parent = parent;
    }
    return found;
  }
  return parent.WaitForChild(name) as CreatableInstances[T];
}

export function getMatch(): Folder {
  return get(ReplicatedStorage, "Match", "Folder");
}

// client -> server: "ability", slot, aim | "item", slot, aim | "pound"
export function getActionRemote(): RemoteEvent {
  return get(getMatch(), "Action", "RemoteEvent");
}

// server -> client: "push", velocity | "flash", seconds | "banner", text | "anim", name
export function getEffectRemote(): RemoteEvent {
  return get(getMatch(), "Effect", "RemoteEvent");
}
