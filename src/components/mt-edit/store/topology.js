// src/stores/topology.js
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  getSatelliteTopology,
  saveTopology as saveTopologyApi,
  saveAsTopology as saveAsTopologyApi,
  deleteTopology as deleteTopologyApi
} from '@/api/topology';
import { globalStore } from '@/components/mt-edit/store/global';

export const useTopologyStore = defineStore('topology', () => {
  const currentSatelliteId = ref('');
  const hasTopology = ref(false);
  const loading = ref(false);
  const saving = ref(false);

  // 组件计数器（用于生成序号）
  const componentCounters = ref({});

  /**
   * 生成组件唯一ID
   */
  const generateComponentId = (componentType) => {
    if (!currentSatelliteId.value) {
      ElMessage.error('请先选择卫星');
      return null;
    }

    // 获取当前类型的计数
    if (!componentCounters.value[componentType]) {
      componentCounters.value[componentType] = 1;
    } else {
      componentCounters.value[componentType]++;
    }

    const counter = componentCounters.value[componentType];
    return `${currentSatelliteId.value}_${componentType}${counter}`;
  };

  /**
   * 重置计数器（从现有组件中重新统计）
   */
  const resetCounters = () => {
    componentCounters.value = {};

    globalStore.done_json.forEach((item) => {
      const match = item.id.match(/^[^_]+_(.+?)(\d+)$/);
      if (match) {
        const type = match[1];
        const num = parseInt(match[2]);
        if (!componentCounters.value[type] || componentCounters.value[type] < num) {
          componentCounters.value[type] = num;
        }
      }
    });
  };

  /**
   * 序列化组态数据
   */
  const serializeTopology = () => {
    const components = [];
    const connections = [];

    globalStore.done_json.forEach((item) => {
      if (item.type === 'sys-line') {
        // 连线
        connections.push({
          connection_id: item.id,
          connection_type: item.type,
          connection_title: item.title,
          start_x: item.props.start_x?.val ?? 0,
          start_y: item.props.start_y?.val ?? 0,
          end_x: item.props.end_x?.val ?? 0,
          end_y: item.props.end_y?.val ?? 0,
          stroke_color: item.props.stroke?.val,
          stroke_width: item.props['stroke-width']?.val,
          marker_start: item.props['marker-start']?.val,
          marker_end: item.props['marker-end']?.val,
          animation_config: {
            ani_type: item.props.ani_type?.val,
            ani_dur: item.props.ani_dur?.val,
            ani_color: item.props.ani_color?.val,
            ani_reverse: item.props.ani_reverse?.val,
            ani_play: item.props.ani_play?.val
          },
          bind_anchors: item.props.bind_anchors?.val
        });
      } else {
        // 组件
        const props = {};
        Object.keys(item.props).forEach((key) => {
          props[key] = item.props[key].val;
        });

        components.push({
          component_id: item.id,
          component_type: item.type,
          component_title: item.title,
          position_x: item.binfo.left,
          position_y: item.binfo.top,
          width: item.binfo.width,
          height: item.binfo.height,
          rotation: item.binfo.angle,
          is_locked: item.lock,
          is_hidden: item.hide,
          properties: props,
          animations: item.common_animations
        });
      }
    });

    return {
      satellite_id: currentSatelliteId.value,
      topology_name: `${currentSatelliteId.value}组态`,
      description: '',
      canvas_config: globalStore.canvasCfg,
      components,
      connections
    };
  };

  /**
   * 反序列化组态数据
   */
  const deserializeTopology = (data) => {
    const doneJson = [];

    // 处理组件
    data.components.forEach((comp) => {
      const props = {};

      // 根据组件类型构建 props
      if (comp.component_type === 'svg') {
        // SVG 组件
        Object.keys(comp.properties).forEach((key) => {
          props[key] = {
            val: comp.properties[key],
            title: key,
            type: inferPropType(key, comp.properties[key])
          };
        });
      }

      doneJson.push({
        id: comp.component_id,
        title: comp.component_title,
        type: comp.component_type,
        binfo: {
          left: comp.position_x,
          top: comp.position_y,
          width: comp.width,
          height: comp.height,
          angle: comp.rotation
        },
        props: props,
        resize: true,
        rotate: true,
        lock: comp.is_locked,
        active: false,
        hide: comp.is_hidden,
        common_animations: comp.animations,
        events: []
      });
    });

    // 处理连线
    data.connections.forEach((conn) => {
      doneJson.push({
        id: conn.connection_id,
        title: conn.connection_title,
        type: conn.connection_type,
        binfo: {
          left: Math.min(conn.start_x, conn.end_x),
          top: Math.min(conn.start_y, conn.end_y),
          width: Math.abs(conn.end_x - conn.start_x),
          height: Math.abs(conn.end_y - conn.start_y),
          angle: 0
        },
        props: {
          start_x: { val: conn.start_x, title: '起点X', type: 'number' },
          start_y: { val: conn.start_y, title: '起点Y', type: 'number' },
          end_x: { val: conn.end_x, title: '终点X', type: 'number' },
          end_y: { val: conn.end_y, title: '终点Y', type: 'number' },
          stroke: { val: conn.stroke_color, title: '线条颜色', type: 'color' },
          'stroke-width': { val: conn.stroke_width, title: '线条宽度', type: 'number' },
          'marker-start': { val: conn.marker_start, title: '起点箭头', type: 'switch' },
          'marker-end': { val: conn.marker_end, title: '终点箭头', type: 'switch' },
          ani_type: { val: conn.animation_config.ani_type, title: '动画类型', type: 'select' },
          ani_dur: { val: conn.animation_config.ani_dur, title: '持续时间', type: 'number' },
          ani_color: { val: conn.animation_config.ani_color, title: '动画颜色', type: 'color' },
          ani_reverse: {
            val: conn.animation_config.ani_reverse,
            title: '动画反转',
            type: 'switch'
          },
          ani_play: { val: conn.animation_config.ani_play, title: '动画播放', type: 'switch' },
          bind_anchors: {
            val: conn.bind_anchors,
            title: '锚点绑定',
            type: 'jsonEdit',
            disabled: true
          }
        },
        resize: false,
        rotate: false,
        lock: false,
        active: false,
        hide: false,
        common_animations: { val: '', delay: 'delay-0s', speed: 'slow', repeat: 'infinite' },
        events: []
      });
    });

    return doneJson;
  };

  /**
   * 推断属性类型
   */
  const inferPropType = (key, value) => {
    if (key.includes('color') || key.includes('Color') || key === 'fill' || key === 'stroke') {
      return 'color';
    }
    if (key === '状态' || key.includes('开关')) {
      return 'select';
    }
    if (typeof value === 'boolean') {
      return 'switch';
    }
    if (typeof value === 'number') {
      return 'number';
    }
    return 'input';
  };

  /**
   * 选择卫星
   */
  const selectSatellite = async (satelliteId) => {
    if (!satelliteId) {
      ElMessage.warning('请选择卫星');
      return false;
    }

    currentSatelliteId.value = satelliteId;
    loading.value = true;

    try {
      const response = await getSatelliteTopology(satelliteId);

      if (response.data && response.data.components) {
        hasTopology.value = true;
        const doneJson = deserializeTopology(response.data);
        globalStore.setGlobalStoreDoneJson(doneJson);

        // 设置画布配置
        if (response.data.canvas_config) {
          Object.assign(globalStore.canvasCfg, response.data.canvas_config);
        }

        resetCounters();
        ElMessage.success('组态加载成功');
      } else {
        hasTopology.value = false;
        globalStore.setGlobalStoreDoneJson([]);
        componentCounters.value = {};
        ElMessage.info('该卫星暂无组态，请开始绘制');
      }

      return true;
    } catch (error) {
      console.error('加载组态失败:', error);
      hasTopology.value = false;
      globalStore.setGlobalStoreDoneJson([]);
      return false;
    } finally {
      loading.value = false;
    }
  };

  /**
   * 保存组态
   */
  const save = async () => {
    if (!currentSatelliteId.value) {
      ElMessage.error('请先选择卫星');
      return false;
    }

    if (globalStore.done_json.length === 0) {
      ElMessage.warning('当前组态为空，无需保存');
      return false;
    }

    saving.value = true;

    try {
      const data = serializeTopology();
      const response = await saveTopologyApi(data);

      if (response.code === 200) {
        hasTopology.value = true;
        ElMessage.success('保存成功');
        return true;
      } else {
        ElMessage.error(response.message || '保存失败');
        return false;
      }
    } catch (error) {
      console.error('保存失败:', error);
      ElMessage.error('保存失败');
      return false;
    } finally {
      saving.value = false;
    }
  };

  /**
   * 另存为
   */
  const saveAs = async (targetSatelliteId) => {
    if (!currentSatelliteId.value) {
      ElMessage.error('请先选择源卫星');
      return false;
    }

    if (!targetSatelliteId) {
      ElMessage.error('请选择目标卫星');
      return false;
    }

    if (globalStore.done_json.length === 0) {
      ElMessage.warning('当前组态为空，无法另存');
      return false;
    }

    try {
      // 检查目标卫星是否已有组态
      const checkResponse = await getSatelliteTopology(targetSatelliteId);
      if (checkResponse.data && checkResponse.data.components) {
        const confirmed = await ElMessageBox.confirm(
          `目标卫星 ${targetSatelliteId} 已有组态，是否覆盖？`,
          '确认覆盖',
          {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'warning'
          }
        );
        if (!confirmed) return false;
      }
    } catch (error) {
      // 目标卫星无组态，继续
    }

    saving.value = true;

    try {
      const data = serializeTopology();

      // 修改所有组件和连线的ID，替换卫星编号
      data.components = data.components.map((comp) => ({
        ...comp,
        component_id: comp.component_id.replace(currentSatelliteId.value, targetSatelliteId)
      }));

      data.connections = data.connections.map((conn) => ({
        ...conn,
        connection_id: conn.connection_id.replace(currentSatelliteId.value, targetSatelliteId)
      }));

      data.satellite_id = targetSatelliteId;
      data.topology_name = `${targetSatelliteId}组态`;

      const response = await saveAsTopologyApi({
        from_satellite_id: currentSatelliteId.value,
        to_satellite_id: targetSatelliteId,
        ...data
      });

      if (response.code === 200) {
        ElMessage.success(`已成功另存到 ${targetSatelliteId}`);
        return true;
      } else {
        ElMessage.error(response.message || '另存失败');
        return false;
      }
    } catch (error) {
      console.error('另存失败:', error);
      ElMessage.error('另存失败');
      return false;
    } finally {
      saving.value = false;
    }
  };

  /**
   * 删除组态
   */
  const deleteCurrentTopology = async () => {
    if (!currentSatelliteId.value) {
      ElMessage.error('请先选择卫星');
      return false;
    }

    try {
      await ElMessageBox.confirm('确定要删除当前组态吗？此操作不可恢复！', '确认删除', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      });

      const response = await deleteTopologyApi(currentSatelliteId.value);

      if (response.code === 200) {
        hasTopology.value = false;
        globalStore.setGlobalStoreDoneJson([]);
        componentCounters.value = {};
        ElMessage.success('删除成功');
        return true;
      } else {
        ElMessage.error(response.message || '删除失败');
        return false;
      }
    } catch (error) {
      if (error !== 'cancel') {
        console.error('删除失败:', error);
        ElMessage.error('删除失败');
      }
      return false;
    }
  };

  return {
    currentSatelliteId,
    hasTopology,
    loading,
    saving,
    generateComponentId,
    selectSatellite,
    save,
    saveAs,
    deleteCurrentTopology,
    resetCounters
  };
});
