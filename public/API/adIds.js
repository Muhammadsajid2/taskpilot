import { request } from "../utils/request";

export function getAdIds(options = {}) {
  const params = new URLSearchParams();

  if (options.page) params.append("page", options.page.toString());
  if (options.size) params.append("size", options.size.toString());
  if (options.sort) params.append("sort", options.sort);
  if (options.populate) params.append("populate", options.populate);
  if (options.populateSelect) {
    params.append("populateSelect", options.populateSelect);
  }

  return request({ url: "/ad-ids", method: "GET", params });
}

export function createAdIds(data) {
  return request({ url: "/ad-ids", method: "POST", data });
}

export function updateAdIds(id, data) {
  return request({ url: `/ad-ids/${id}`, method: "PATCH", data });
}

export function deleteAdIds(id) {
  return request({ url: `/ad-ids/${id}`, method: "DELETE" });
}
