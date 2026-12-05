import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export interface WidgetEpisode {
  show: string;
  code: string;
  /** Air time (ms since 1970), or null when only the date is known. */
  at: number | null;
  /** The air date at local noon (ms), used when there is no clock time. */
  day: number;
}
export interface NextEpisodesProps {
  items: WidgetEpisode[];
}

/**
 * Home-screen widget: the next episodes of the shows you follow. It is drawn by iOS itself, so the times
 * are formatted in the phone's own time zone and keep ticking while the app is closed.
 */
const NextEpisodes = (props: NextEpisodesProps, env: WidgetEnvironment) => {
  'widget';
  const family = env.widgetFamily ?? 'systemSmall';
  const count = family === 'systemLarge' || family === 'systemExtraLarge' ? 6 : family === 'systemMedium' ? 3 : 1;
  const items = (props.items ?? []).slice(0, count);

  return (
    <VStack
      alignment="leading"
      spacing={8}
      modifiers={[padding({ all: 4 }), containerBackground('#0D1020', 'widget')]}
    >
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('#A59BFF')]}>myTVcal</Text>
      {items.length === 0 ? (
        <Text modifiers={[font({ size: 14 }), foregroundStyle('#A9ADCB')]}>Nothing coming up. Follow a show in the app.</Text>
      ) : (
        items.map((e, i) => (
          <HStack key={`${e.show}-${e.code}-${i}`} spacing={8}>
            <VStack alignment="leading" spacing={2}>
              <Text modifiers={[font({ size: count === 1 ? 17 : 14, weight: 'bold' }), foregroundStyle('#F3F4FB')]}>{e.show}</Text>
              <Text modifiers={[font({ size: 12 }), foregroundStyle('#A9ADCB')]}>{e.code}</Text>
            </VStack>
            <Spacer />
            <VStack alignment="trailing" spacing={2}>
              <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('#FFB547')]} date={new Date(e.at ?? e.day)} dateStyle={e.at ? 'relative' : 'date'} />
              {e.at ? (
                <Text modifiers={[font({ size: 12 }), foregroundStyle('#A9ADCB')]} date={new Date(e.at)} dateStyle="time" />
              ) : (
                <Text modifiers={[font({ size: 12 }), foregroundStyle('#A9ADCB')]}>Date only</Text>
              )}
            </VStack>
          </HStack>
        ))
      )}
    </VStack>
  );
};

export default createWidget<NextEpisodesProps>('NextEpisodes', NextEpisodes, { items: [] });
