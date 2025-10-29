import { defineStore } from 'pinia';
import { ElMessage } from 'element-plus';
import { getSatelliteTopology, saveTopology, saveAsTopology, deleteTopology } from '@/api/topology';
import { globalStore } from '@/components/mt-edit/store/global';

export const useTopologyStore = defineStore('topology', {
  state: () => ({
    currentSatelliteId: '',
    hasTopology: false,
    loading: false,
    saving: false,
    componentCounters: {},
    leftAsideConfig: null
  }),

  actions: {
    /**
     * 设置组件库配置
     */
    setLeftAsideConfig(config) {
      this.leftAsideConfig = config;
      console.log('📚 组件库配置已设置:', config);

      // 验证配置
      if (config && config instanceof Map) {
        console.log('✅ 配置类型正确 (Map)');
        console.log('📊 配置分类数:', config.size);

        // 打印所有分类
        for (const [key, items] of config.entries()) {
          console.log(`  - ${key}: ${items.length} 个组件`);
        }
      } else {
        console.error('❌ 配置类型错误，应该是 Map');
      }
    },

    /**
     * 从组件库配置中获取组件模板
     */
    getComponentTemplate(componentType) {
      console.log(`🔍 查找组件模板: ${componentType}`);

      if (!this.leftAsideConfig) {
        console.error('❌ 组件库配置未设置');
        return null;
      }

      if (!(this.leftAsideConfig instanceof Map)) {
        console.error('❌ 组件库配置类型错误');
        return null;
      }

      // 遍历组件库配置查找匹配的组件类型
      for (const [categoryKey, items] of this.leftAsideConfig.entries()) {
        if (!Array.isArray(items)) {
          console.warn(`⚠️ 分类 ${categoryKey} 的数据不是数组`);
          continue;
        }

        const template = items.find((item) => {
          // 匹配 type 或 id
          return item.type === componentType || item.id === componentType;
        });

        if (template) {
          console.log(`✅ 找到组件模板: ${componentType} (在分类: ${categoryKey})`, template);
          return template;
        }
      }

      console.warn(`⚠️ 未找到组件模板: ${componentType}`);
      return null;
    },

    /**
     * 生成默认 props 结构
     */
    generateDefaultProps() {
      return {
        // 默认的一些通用属性
        width: {
          val: 100,
          type: 'number',
          title: '宽度'
        },
        height: {
          val: 100,
          type: 'number',
          title: '高度'
        },
        opacity: {
          val: 1,
          type: 'number',
          title: '透明度'
        }
      };
    },

    /**
     * 合并 props：确保结构完整
     */
    mergeProps(templateProps, savedProps) {
      console.log('🔄 开始合并 Props...');
      console.log('  - 模板 props:', templateProps);
      console.log('  - 保存的 props:', savedProps);

      const mergedProps = {};

      // 如果模板 props 不存在或为空，使用默认 props
      const baseProps =
        templateProps && Object.keys(templateProps).length > 0
          ? templateProps
          : this.generateDefaultProps();

      console.log('  - 基础 props:', baseProps);

      // 遍历基础 props
      for (const key in baseProps) {
        const baseProp = baseProps[key];

        // 确保结构完整
        mergedProps[key] = {
          val: baseProp?.val ?? '',
          type: baseProp?.type ?? 'input',
          title: baseProp?.title ?? key
        };

        // 用数据库中的值覆盖
        if (savedProps && savedProps[key] !== undefined) {
          if (
            typeof savedProps[key] === 'object' &&
            savedProps[key] !== null &&
            'val' in savedProps[key]
          ) {
            mergedProps[key].val = savedProps[key].val;
          } else {
            mergedProps[key].val = savedProps[key];
          }
        }
      }

      // 处理数据库中有但模板中没有的 props
      for (const key in savedProps) {
        if (!mergedProps[key]) {
          const savedProp = savedProps[key];

          if (typeof savedProp === 'object' && savedProp !== null && 'val' in savedProp) {
            mergedProps[key] = {
              val: savedProp.val ?? '',
              type: savedProp.type ?? 'input',
              title: savedProp.title ?? key
            };
          } else {
            mergedProps[key] = {
              val: savedProp ?? '',
              type: 'input',
              title: key
            };
          }
        }
      }

      console.log('✅ Props 合并完成:', mergedProps);
      return mergedProps;
    },

    /**
     * 反序列化：数据库格式 -> 画布格式
     */
    deserializeTopology(data) {
      console.log('🔄 开始反序列化组态数据...');
      console.log('📦 原始数据:', data);

      const canvasItems = [];

      // 转换组件
      if (data.components && Array.isArray(data.components)) {
        console.log(`📦 处理 ${data.components.length} 个组件`);

        data.components.forEach((comp, index) => {
          console.log(`\n--- 处理组件 ${index + 1}/${data.components.length} ---`);
          console.log('组件数据:', comp);

          // 获取模板
          const template = this.getComponentTemplate(comp.component_type);

          if (!template) {
            console.warn(`⚠️ 组件 ${comp.component_type} 未找到模板，使用默认配置`);
          }

          // 合并 props（即使没有模板也要生成默认 props）
          const mergedProps = this.mergeProps(template?.props || {}, comp.properties || {});

          // 构建画布元素
          const canvasItem = {
            id: comp.component_id,
            type: comp.component_type,
            title: comp.component_name || template?.title || comp.component_type,

            // 从模板获取，如果没有则使用空字符串
            thumbnail: template?.thumbnail || '',
            config: template?.config || { width: 100, height: 100 },

            binfo: {
              left: comp.position?.x ?? 0,
              top: comp.position?.y ?? 0,
              width: comp.position?.width ?? template?.config?.width ?? 100,
              height: comp.position?.height ?? template?.config?.height ?? 100,
              angle: comp.position?.rotation ?? 0
            },

            // 使用合并后的完整 props
            props: mergedProps,

            // 动画配置
            common_animations: template?.common_animations || {
              val: '',
              delay: 'delay-0s',
              speed: 'slow',
              repeat: 'infinite'
            },

            resize: true,
            rotate: true,
            lock: false,
            hide: false,
            active: false,
            events: []
          };

          console.log('✅ 生成的画布元素:', canvasItem);
          canvasItems.push(canvasItem);
        });
      }

      // 转换连接线
      if (data.connections && Array.isArray(data.connections)) {
        console.log(`📦 处理 ${data.connections.length} 条连线`);

        data.connections.forEach((conn, index) => {
          console.log(`\n--- 处理连线 ${index + 1}/${data.connections.length} ---`);

          const points = conn.line_data?.points || [];
          const firstPoint = points[0] || { x: 0, y: 0 };

          const lineItem = {
            id: conn.connection_id,
            type: 'sys-line',
            title: conn.connection_name || '连接线',
            binfo: {
              left: firstPoint.x,
              top: firstPoint.y,
              width: 0,
              height: 0,
              angle: 0
            },
            props: {
              point_position: {
                val: points,
                type: 'jsonEdit',
                title: '点坐标'
              },
              stroke: {
                val: conn.visual_config?.stroke || '#409EFF',
                type: 'color',
                title: '线条颜色'
              },
              'stroke-width': {
                val: conn.visual_config?.['stroke-width'] || 2,
                type: 'number',
                title: '线条宽度'
              },
              'marker-start': {
                val: conn.visual_config?.['marker-start'] || '',
                type: 'select',
                title: '起点标记'
              },
              'marker-end': {
                val: conn.visual_config?.['marker-end'] || 'url(#mark-arrow)',
                type: 'select',
                title: '终点标记'
              },
              bind_anchors: {
                val: { start: null, end: null },
                type: 'jsonEdit',
                title: '绑定锚点'
              }
            },
            resize: false,
            rotate: false,
            lock: false,
            hide: false,
            active: false,
            common_animations: {
              val: '',
              delay: 'delay-0s',
              speed: 'slow',
              repeat: 'infinite'
            },
            events: []
          };

          console.log('✅ 生成的连线元素:', lineItem);
          canvasItems.push(lineItem);
        });
      }

      console.log('✅ 反序列化完成，共 ' + canvasItems.length + ' 个元素');
      return canvasItems;
    },

    // ... 其他方法保持不变 ...

    async selectSatellite(satelliteId) {
      if (!satelliteId) {
        ElMessage.warning('请选择卫星');
        return false;
      }

      console.log(`\n🎯 ========== 选择卫星: ${satelliteId} ==========`);
      this.currentSatelliteId = satelliteId;
      this.loading = true;

      try {
        const response = await getSatelliteTopology(satelliteId);
        console.log('📦 API 响应:', response);

        if (response.data && response.data.code === 200 && response.data.data) {
          this.hasTopology = true;
          const topologyData = response.data.data;

          console.log('📋 组态数据:', topologyData);

          // 转换数据库格式为画布格式
          const canvasData = this.deserializeTopology(topologyData);

          console.log('🎨 准备设置到画布的数据:', canvasData);

          // 设置到全局 store
          globalStore.setGlobalStoreDoneJson(canvasData);

          console.log('✅ 已设置到 globalStore.done_json');
          console.log('验证:', globalStore.done_json);

          // 应用画布配置
          if (topologyData.canvas_config) {
            Object.assign(globalStore.canvasCfg, topologyData.canvas_config);
          }

          // 重置计数器
          this.resetCounters();

          ElMessage.success(`加载成功: ${canvasData.length} 个元素`);
          return true;
        } else if (response.data && response.data.code === 404) {
          this.hasTopology = false;
          globalStore.setGlobalStoreDoneJson([]);
          this.componentCounters = {};
          ElMessage.info('该卫星暂无组态');
          return true;
        } else {
          throw new Error(response.data?.message || '加载失败');
        }
      } catch (error) {
        console.error('❌ 加载组态失败:', error);
        this.hasTopology = false;
        globalStore.setGlobalStoreDoneJson([]);

        if (error.response?.status === 404) {
          ElMessage.info('该卫星暂无组态');
        } else {
          ElMessage.error('加载组态失败: ' + (error.message || '未知错误'));
        }
        return false;
      } finally {
        this.loading = false;
      }
    },

    // 序列化、保存、删除等方法保持不变...
    serializeTopology(satelliteId, doneJson) {
      console.log('🔄 开始序列化组态数据...');

      const components = [];
      const connections = [];

      doneJson.forEach((item) => {
        if (item.type === 'sys-line') {
          // 连接线
          connections.push({
            connection_id: item.id,
            connection_name: item.title || '连接线',
            from_component_id: null,
            to_component_id: null,
            from_port: null,
            to_port: null,
            connection_type: 'sys-line',
            line_data: {
              points: item.props?.point_position?.val || []
            },
            properties: item.props || {},
            visual_config: {
              stroke: item.props?.stroke?.val,
              'stroke-width': item.props?.['stroke-width']?.val,
              'marker-start': item.props?.['marker-start']?.val,
              'marker-end': item.props?.['marker-end']?.val
            }
          });
        } else {
          // 组件
          components.push({
            component_id: item.id,
            component_type: item.type,
            component_name: item.title || item.type,
            position: {
              x: item.binfo?.left || 0,
              y: item.binfo?.top || 0,
              width: item.binfo?.width || 100,
              height: item.binfo?.height || 100,
              rotation: item.binfo?.angle || 0
            },
            properties: item.props || {},
            visual_config: {}
          });
        }
      });

      const result = {
        satellite_id: satelliteId,
        topology_name: `${satelliteId}组态`,
        description: '',
        canvas_config: globalStore.canvasCfg,
        components,
        connections
      };

      console.log('✅ 序列化完成:', {
        components: result.components.length,
        connections: result.connections.length
      });

      return result;
    },

    async save() {
      if (!this.currentSatelliteId) {
        ElMessage.error('请先选择卫星');
        return false;
      }

      const doneJson = globalStore.done_json || [];
      console.log(`💾 开始保存组态，元素数量: ${doneJson.length}`);

      this.saving = true;

      try {
        const topologyData = this.serializeTopology(this.currentSatelliteId, doneJson);
        console.log('📤 发送数据:', topologyData);

        const response = await saveTopology(topologyData);
        console.log('📦 保存响应:', response);

        if (response.data && response.data.code === 200) {
          this.hasTopology = true;
          console.log('✅ 保存成功');
          return true;
        } else {
          throw new Error(response.data?.message || '保存失败');
        }
      } catch (error) {
        console.error('❌ 保存失败:', error);
        console.error('错误详情:', error.response?.data);
        ElMessage.error(
          '保存失败: ' + (error.response?.data?.message || error.message || '未知错误')
        );
        return false;
      } finally {
        this.saving = false;
      }
    },
    async saveAs(targetSatelliteId) {
      if (!this.currentSatelliteId) {
        ElMessage.error('请先选择源卫星');
        return false;
      }

      if (!targetSatelliteId) {
        ElMessage.error('请选择目标卫星');
        return false;
      }

      const doneJson = globalStore.done_json || [];
      if (doneJson.length === 0) {
        ElMessage.warning('画布为空，无法另存为');
        return false;
      }

      console.log(`💾 另存为: ${this.currentSatelliteId} -> ${targetSatelliteId}`);

      try {
        const topologyData = this.serializeTopology(this.currentSatelliteId, doneJson);

        const saveAsData = {
          from_satellite_id: this.currentSatelliteId,
          to_satellite_id: targetSatelliteId,
          topology_name: topologyData.topology_name,
          description: topologyData.description,
          canvas_config: topologyData.canvas_config,
          components: topologyData.components,
          connections: topologyData.connections
        };

        const response = await saveAsTopology(saveAsData);

        if (response.data && response.data.code === 200) {
          console.log('✅ 另存为成功');
          return true;
        } else {
          throw new Error(response.data?.message || '另存为失败');
        }
      } catch (error) {
        console.error('❌ 另存为失败:', error);
        ElMessage.error(
          '另存为失败: ' + (error.response?.data?.message || error.message || '未知错误')
        );
        return false;
      }
    },
    async deleteCurrentTopology() {
      if (!this.currentSatelliteId) {
        ElMessage.error('请先选择卫星');
        return false;
      }

      try {
        const response = await deleteTopology(this.currentSatelliteId);

        if (response.data && response.data.code === 200) {
          this.hasTopology = false;
          globalStore.setGlobalStoreDoneJson([]);
          this.componentCounters = {};
          ElMessage.success('删除成功');
          console.log('✅ 删除成功');
          return true;
        } else {
          throw new Error(response.data?.message || '删除失败');
        }
      } catch (error) {
        console.error('❌ 删除失败:', error);
        ElMessage.error(
          '删除失败: ' + (error.response?.data?.message || error.message || '未知错误')
        );
        return false;
      }
    },

    generateComponentId(componentType) {
      if (!this.currentSatelliteId) {
        console.error('❌ 未选择卫星，无法生成ID');
        return null;
      }

      if (!this.componentCounters[componentType]) {
        this.componentCounters[componentType] = 1;
      } else {
        this.componentCounters[componentType]++;
      }

      const counter = this.componentCounters[componentType];
      const uniqueId = `${this.currentSatelliteId}_${componentType}${counter}`;

      console.log(`✅ 生成组件ID: ${uniqueId}`);
      return uniqueId;
    },

    resetCounters() {
      const counters = {};

      globalStore.done_json.forEach((item) => {
        const match = item.id.match(/^[^_]+_(.+?)(\d+)$/);
        if (match) {
          const type = match[1];
          const num = parseInt(match[2]);

          if (!counters[type] || counters[type] < num) {
            counters[type] = num;
          }
        }
      });

      this.componentCounters = counters;
      console.log('📊 计数器已重置:', this.componentCounters);
    }
  }
});
