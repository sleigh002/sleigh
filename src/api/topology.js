// src/api/topology.js
import request from './config/http';

/**
 * 检查卫星是否有组态
 * @param {string} satelliteId - 卫星ID
 */
export const checkSatelliteTopology = (satelliteId) => {
  return request({
    url: `/api/topology/check/${satelliteId}`,
    method: 'get'
  });
};

/**
 * 加载卫星组态
 * @param {string} satelliteId - 卫星ID
 */
export const getSatelliteTopology = (satelliteId) => {
  return request({
    url: `/api/topology/load/${satelliteId}`,
    method: 'get'
  });
};

/**
 * 保存组态（新建或更新）
 * @param {object} data - 组态数据
 */
export const saveTopology = (data) => {
  return request({
    url: '/api/topology/save',
    method: 'post',
    data
  });
};

/**
 * 另存为（复制到新卫星）
 * @param {object} data - 组态数据
 */
export const saveAsTopology = (data) => {
  return request({
    url: '/api/topology/save-as',
    method: 'post',
    data
  });
};

/**
 * 删除组态
 * @param {string} satelliteId - 卫星ID
 */
export const deleteTopology = (satelliteId) => {
  return request({
    url: `/api/topology/delete/${satelliteId}`,
    method: 'delete'
  });
};

/**
 * 获取组态统计信息
 * @param {string} satelliteId - 卫星ID
 */
export const getTopologyStats = (satelliteId) => {
  return request({
    url: `/api/topology/stats/${satelliteId}`,
    method: 'get'
  });
};

/**
 * 获取所有组件类型
 */
export const getComponentTypes = () => {
  return request({
    url: '/api/topology/component-types',
    method: 'get'
  });
};
