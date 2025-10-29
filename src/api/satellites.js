import request from './config/http';

/**
 * 获取所有活动卫星列表（用于下拉选择）
 */
export const getSatellites = () => {
  return request({
    url: '/api/satellites/getsatellites',
    method: 'get'
  });
};

/**
 * 根据卫星ID获取卫星详情
 * @param {string} satelliteId - 卫星ID
 */
export const getSatelliteById = (satelliteId) => {
  return request({
    url: `/api/satellites/getsatellite/${satelliteId}`,
    method: 'get'
  });
};

/**
 * 获取所有卫星（包括已停用）
 */
export const getAllSatellites = () => {
  return request({
    url: '/api/satellites/getall',
    method: 'get'
  });
};
