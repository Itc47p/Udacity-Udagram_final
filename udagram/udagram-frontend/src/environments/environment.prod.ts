interface UdagramWindow extends Window {
  udagramConfig?: {
    apiHost?: string;
  };
}

const runtimeConfig = (window as UdagramWindow).udagramConfig;

if (!runtimeConfig || !runtimeConfig.apiHost) {
  throw new Error('Production API URL is missing from assets/runtime-config.js');
}

export const environment = {
  production: true,
  appName: 'Udagram',
  apiHost: runtimeConfig.apiHost,
};
