/**
 * Minimal stand-in for the parts of Flamework that AMS used, with one addition:
 * everything can be torn down again, which is what makes combat hot-swappable.
 */
import { CollectionService, ServerStorage } from "@rbxts/services";
import { clearMiddleware } from "./modules/Middleware";

export interface OnInit {
	onInit(): void;
}

export interface OnStart {
	onStart(): void;
}

type Task = Callback | RBXScriptConnection | { Destroy(): void };

class Maid {
	private tasks: Task[] = [];

	GiveTask(item: Task) {
		this.tasks.push(item);
	}

	clean() {
		const tasks = this.tasks;
		this.tasks = [];
		for (const item of tasks) {
			if (typeIs(item, "function")) {
				(item as () => void)();
			} else if (typeIs(item, "RBXScriptConnection")) {
				item.Disconnect();
			} else {
				(item as { Destroy(): void }).Destroy();
			}
		}
	}
}

const connections: RBXScriptConnection[] = [];
const cleanups: (() => void)[] = [];

export function track(connection: RBXScriptConnection) {
	connections.push(connection);
	return connection;
}

export function onShutdown(callback: () => void) {
	cleanups.push(callback);
}

let pending: Instance | undefined;

export class BaseComponent<A extends object = {}, I extends Instance = Instance> {
	public readonly instance: I;
	public readonly attributes: A;
	public readonly maid = new Maid();

	constructor() {
		assert(pending, "components are only created by the combat framework");
		this.instance = pending as I;
		this.attributes = pending.GetAttributes() as unknown as A;
	}

	public onAttributeChanged(key: string, callback: (value: unknown) => void) {
		this.maid.GiveTask(
			this.instance
				.GetAttributeChangedSignal(key)
				.Connect(() => callback(this.instance.GetAttribute(key))),
		);
	}
}

interface ComponentConfig {
	tag: string;
	defaults?: Record<string, string>;
}

const componentTypes = new Map<string, { ctor: object; defaults?: Record<string, string> }>();
const active = new Map<Instance, BaseComponent>();
const serviceTypes: object[] = [];
const singletons = new Map<object, object>();

export function Component(config?: ComponentConfig) {
	return <T extends object>(ctor: T) => {
		if (config) componentTypes.set(config.tag, { ctor, defaults: config.defaults });
	};
}

export function Service(_config?: object) {
	return <T extends object>(ctor: T) => {
		serviceTypes.push(ctor);
	};
}

export function Dependency<T>(ctor: unknown): T {
	let instance = singletons.get(ctor as object);
	if (!instance) {
		instance = new (ctor as new () => object)();
		singletons.set(ctor as object, instance);
	}
	return instance as T;
}

export const components = {
	getComponent<T>(instance: Instance): T | undefined {
		return active.get(instance) as unknown as T | undefined;
	},
};

function addComponent(tag: string, instance: Instance) {
	const info = componentTypes.get(tag);
	if (!info || active.has(instance) || instance.IsDescendantOf(ServerStorage)) return;

	if (info.defaults) {
		for (const [key, value] of pairs(info.defaults)) {
			if (instance.GetAttribute(key as string) === undefined) instance.SetAttribute(key as string, value);
		}
	}

	pending = instance;
	const [ok, result] = pcall(() => new (info.ctor as new () => BaseComponent)());
	pending = undefined;
	if (!ok) {
		warn(`[Combat] failed to set up ${tag} "${instance.Name}": ${result}`);
		return;
	}
	const component = result as BaseComponent;
	active.set(instance, component);
	(component as unknown as Partial<OnStart>).onStart?.();
}

function removeComponent(instance: Instance) {
	const component = active.get(instance);
	if (!component) return;
	active.delete(instance);
	component.maid.clean();
}

export function ignite() {
	for (const ctor of serviceTypes) Dependency(ctor);
	for (const ctor of serviceTypes) Dependency<Partial<OnInit>>(ctor).onInit?.();

	for (const [tag] of componentTypes) {
		track(CollectionService.GetInstanceAddedSignal(tag).Connect((instance) => addComponent(tag, instance)));
		track(CollectionService.GetInstanceRemovedSignal(tag).Connect((instance) => removeComponent(instance)));
		for (const instance of CollectionService.GetTagged(tag)) addComponent(tag, instance);
	}
}

interface Disposable {
	janitor: { Cleanup(): void };
	Actions?: Record<string, { Status?: string; End(): void }>;
	PlayerDestroy?: () => void;
}

export function shutdown() {
	const live: [Instance, BaseComponent][] = [];
	for (const [instance, component] of active) live.push([instance, component]);

	for (const [instance, component] of live) {
		const tool = component as unknown as Disposable;
		if (tool.Actions) {
			for (const [, action] of pairs(tool.Actions)) {
				const current = action as unknown as { Status?: string; End(): void };
				if (current.Status === "STARTED") pcall(() => current.End());
			}
		}
		pcall(() => tool.janitor.Cleanup());
		pcall(() => tool.PlayerDestroy?.());
		removeComponent(instance);
		instance.Destroy();
	}

	for (const connection of connections) connection.Disconnect();
	connections.clear();
	for (const cleanup of cleanups) pcall(cleanup);
	cleanups.clear();
	singletons.clear();
	clearMiddleware();
}
