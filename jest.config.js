/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
  collectCoverageFrom: [
    'src/domain/**/*.ts',
    'src/application/**/*.ts',
    'src/adapters/**/*.ts',
    '!**/*.d.ts',
  ],
  modulePathIgnorePatterns: ['<rootDir>/node_modules/'],
};
