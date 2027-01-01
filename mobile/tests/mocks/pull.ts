import { act, screen } from '@testing-library/react-native'

/** Puxa a lista (pelo testID dela) para atualizar. */
export const pullToRefresh = (testID: string): Promise<void> => act(async () => screen.getByTestId(testID).props.refreshControl.props.onRefresh())
