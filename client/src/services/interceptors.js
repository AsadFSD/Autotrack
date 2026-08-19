// Lightweight axios interceptor setup used by the client when needed.
export function setupInterceptors(axiosInstance) {
  if (!axiosInstance || !axiosInstance.interceptors) return;

  axiosInstance.interceptors.request.use(
    (config) => {
      // add any global headers or auth tokens here if store provides them
      return config;
    },
    (err) => Promise.reject(err)
  );

  axiosInstance.interceptors.response.use(
    (res) => res,
    (err) => {
      // global error handling placeholder
      return Promise.reject(err);
    }
  );
}

export default setupInterceptors;
