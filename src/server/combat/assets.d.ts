interface CombatAssets extends Folder {
	Particles: Folder & {
		Blood1: ParticleEmitter;
		Blood2: ParticleEmitter;
		Blood3: ParticleEmitter;
		SparkEmitter: ParticleEmitter;
	};
	Sounds: Folder;
}
