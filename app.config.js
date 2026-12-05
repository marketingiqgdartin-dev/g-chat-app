const app = require('./app.json');

/** Web export is hosted at /g-chat-app/app/. Native bundles keep an empty base URL. */
module.exports = () => {
  const experiments = { ...app.expo.experiments };
  if (process.env.EXPO_WEB_EXPORT === '1') {
    experiments.baseUrl = '/g-chat-app/app';
  }
  return {
    expo: {
      ...app.expo,
      experiments,
    },
  };
};
