/**
 * Adds the iOS home-screen widget only when ENABLE_WIDGETS=1 (the "widgets" build profile in eas.json),
 * so normal store builds never depend on it. Everything else comes from app.json.
 */
module.exports = ({ config }) => {
  if (process.env.ENABLE_WIDGETS !== '1') return config;
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      [
        'expo-widgets',
        {
          widgets: [
            {
              name: 'NextEpisodes',
              displayName: 'Next episodes',
              description: 'The next episodes of the shows you follow, in your time zone.',
              ios: { supportedFamilies: ['systemSmall', 'systemMedium', 'systemLarge'] },
            },
          ],
        },
      ],
    ],
  };
};
