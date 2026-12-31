/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testTimeout: 15000,
  // Cada processo guarda na memória os módulos de todo arquivo que roda e não devolve: na suíte inteira passavam de
  // 1,3 GB cada, um por núcleo, e a máquina de 16 GB ficava sem memória. Acima do limite ele é trocado por um novo.
  maxWorkers: '50%',
  workerIdleMemoryLimit: '700MB',
  setupFiles: ['react-native-gesture-handler/jestSetup', '<rootDir>/jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/']
}
