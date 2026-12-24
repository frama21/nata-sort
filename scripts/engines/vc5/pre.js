// Upstream's assert() messages are noise: a failed decode already throws.
Module["printErr"] ??= () => {}
