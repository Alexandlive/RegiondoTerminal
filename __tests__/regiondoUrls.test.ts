/**
 * @format
 */

import {
  getRegiondoPosUri,
  REGIONDO_POS_LOGIN_URL,
} from '../config/regiondoUrls';

describe('regiondoUrls', () => {
  it('opens Regiondo POS login as the WebView entry', () => {
    expect(REGIONDO_POS_LOGIN_URL).toBe(
      'https://login.regiondo.com/?_locale=en-GB',
    );
    expect(getRegiondoPosUri()).toBe(REGIONDO_POS_LOGIN_URL);
  });
});
