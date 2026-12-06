import { PERSONAL_LINK_PREFIXES } from './personalRoutes';
import { initGa4 } from './ga4Runtime';
(window as unknown as Record<string, unknown>)['ga-disable-G-C0XMZG0KDQ'] = true;
initGa4({
  "measurementId": "G-N9T6SRHBCK",
  "hosts": [
    "cykelhjalpen.se",
    "www.cykelhjalpen.se"
  ],
  "excluded": [
    "/admin",
    "/dashboard",
    "/serviceorder",
    ...PERSONAL_LINK_PREFIXES
  ],
  "consentKey": "cykelhjalpen_cookie_consent",
  "consentFormat": "updro"
});
