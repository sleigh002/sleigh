<template>
  <div id="mt-left-aside" class="pt-10px h-1/1 box-border p-x-10px">
    <!-- 搜索框 -->
    <el-input
      v-model="search_str"
      class="pb-10px pr-10px"
      placeholder="请输入关键字进行搜索"
    ></el-input>

    <!-- 主内容区 - 组件库 -->
    <div class="h-55/100">
      <el-scrollbar class="pr-10px" :view-style="{ height: '100%' }">
        <el-collapse v-model="active_names">
          <el-collapse-item
            v-for="config_item_key in checked_keys"
            :key="config_item_key"
            :title="config_item_key"
            :name="config_item_key"
          >
            <div class="flex flex-wrap">
              <div
                draggable="true"
                @dragstart="onDragStart(config_item_key, item.id)"
                @touchstart.passive="onDragStart(config_item_key, item.id)"
                class="w-40px h-40px"
                v-for="(item, index) in getFilteritems(
                  leftAsideProps.leftAsideConfig.get(config_item_key)
                )"
                :key="item.id"
              >
                <el-tooltip
                  v-model:visible="is_show_tooltip[`${config_item_key}${item.id}`]"
                  placement="right"
                  :width="200"
                  :effect="isDark ? 'dark' : 'light'"
                  :show-arrow="false"
                  :hide-after="0"
                  trigger="hover"
                  :enterable="false"
                  :offset="getOffset(index + 1)"
                >
                  <el-image
                    draggable="false"
                    class="w-30px h-30px select-none"
                    :class="isDark ? 'bg-amber-50' : ''"
                    :src="item.thumbnail"
                  />
                  <template #content>
                    <div class="flex justify-center items-center">
                      <div class="flex flex-col">
                        <el-text>{{ item.title }}</el-text>
                        <el-image
                          class="w-100px h-100px pt-5px"
                          :class="isDark ? 'bg-amber-50' : ''"
                          :src="item.thumbnail"
                        />
                      </div>
                    </div>
                  </template>
                </el-tooltip>
              </div>
            </div>
          </el-collapse-item>
        </el-collapse>
      </el-scrollbar>
    </div>

    <!-- 底部操作区 -->
    <div class="h-40/100 flex flex-col justify-start ct-border gap-2 p-2 overflow-y-auto">
      <!-- 图库管理按钮 -->
      <el-button
        class="w-full"
        size="default"
        @click="onManageClick"
        style="margin-top: 10px; margin-bottom: 10px"
      >
        <el-icon style="margin-right: 4px"><Setting /></el-icon>
        图库管理
      </el-button>

      <!-- ✅ 新增：卫星选择区域 -->
      <div class="w-full">
        <div class="text-xs mb-1 flex items-center justify-between">
          <span style="color: #ccc"> 卫星编号 <span style="color: #f56c6c">*</span> </span>
          <el-tag v-if="satellite_id" type="success" size="small" effect="plain"> 已选择 </el-tag>
        </div>
        <el-select
          v-model="satellite_id"
          placeholder="请选择卫星"
          class="w-full"
          size="default"
          @change="handleSatelliteChange"
          filterable
          clearable
        >
          <el-option
            v-for="item in satelliteOptions"
            :key="item.satellite_id"
            :label="`${item.satellite_id} - ${item.name}`"
            :value="item.satellite_id"
          >
            <span>{{ item.satellite_id }}</span>
            <span style="float: right; color: #8492a6; font-size: 12px">{{ item.name }}</span>
          </el-option>
        </el-select>
        <div v-if="satelliteOptions.length === 0" class="text-xs mt-1" style="color: #f56c6c">
          暂无卫星数据，请先添加卫星
        </div>
        <div v-else-if="satellite_id" class="text-xs mt-1" style="color: #67c23a">
          ✓ 当前：{{ currentSatelliteName }}
        </div>
      </div>

      <!-- ✅ 新增：组态保存操作 -->
      <div class="w-full" v-if="satellite_id">
        <div class="text-xs mb-1 flex items-center justify-between">
          <span style="color: #ccc">组态保存</span>
          <el-tag v-if="hasUnsavedChanges" type="warning" size="small" effect="dark">
            未保存
          </el-tag>
          <el-tag v-else type="success" size="small" effect="plain"> 已保存 </el-tag>
        </div>

        <div class="flex gap-2">
          <el-button
            type="primary"
            size="small"
            :loading="saving"
            @click="handleSave"
            class="flex-1"
          >
            <el-icon style="margin-right: 4px"><Document /></el-icon>
            保存
          </el-button>
          <el-button type="success" size="small" @click="handleSaveAs" class="flex-1">
            <el-icon style="margin-right: 4px"><CopyDocument /></el-icon>
            另存
          </el-button>
        </div>

        <div v-if="lastSaveTime" class="text-xs mt-1 text-center" style="color: #909399">
          上次保存: {{ formatSaveTime(lastSaveTime) }}
        </div>

        <!-- 组态统计信息 -->
        <div v-if="topologyStats" class="text-xs mt-2 p-2 rounded" style="background: #f5f7fa">
          <div class="flex justify-between">
            <span style="color: #606266">组件数:</span>
            <span style="color: #409eff; font-weight: bold">{{
              topologyStats.componentCount
            }}</span>
          </div>
          <div class="flex justify-between mt-1">
            <span style="color: #606266">连接线:</span>
            <span style="color: #67c23a; font-weight: bold">{{
              topologyStats.connectionCount
            }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 图库管理对话框 -->
    <el-dialog v-model="manage_dialog_visiable" title="图库管理" width="80%" destroy-on-close>
      <div class="flex">
        <div>
          <div>
            <div class="flex justify-center">
              <el-checkbox v-model="check_all" :indeterminate="is_indeterminate">全选</el-checkbox>
            </div>
            <el-scrollbar height="50vh">
              <el-tree
                ref="treeRef"
                :data="classify_list"
                :highlight-current="true"
                show-checkbox
                @check-change="handleCheckChange"
                node-key="label"
                :default-checked-keys="checked_keys"
                @node-click="onNodeClick"
              ></el-tree>
            </el-scrollbar>
            <el-upload
              ref="uploadRef"
              class="w-24px h-24px"
              v-model:file-list="up_img_list"
              :auto-upload="false"
              :limit="1"
              :show-file-list="false"
              :on-change="onUpLoadChange"
              accept="image/*"
            >
              <el-button type="primary">本地上传</el-button>
            </el-upload>
          </div>
        </div>

        <el-divider direction="vertical" class="h-50vh ml-40px"></el-divider>
        <div v-if="selected_node_key">
          <el-scrollbar height="50vh">
            <div class="flex flex-wrap">
              <div
                v-for="item in leftAsideProps.leftAsideConfig.get(selected_node_key)"
                :key="item.id"
                class="w-160px h-160px flex flex-wrap justify-center items-center cursor-pointer relative"
                @mouseenter="show_del_local_file = item.id"
                @mouseleave="show_del_local_file = null"
              >
                <el-tooltip
                  :effect="isDark ? 'dark' : 'light'"
                  :content="item.title"
                  placement="top"
                >
                  <div>
                    <el-image
                      class="w-60px h-60px"
                      :class="isDark ? 'bg-amber-50' : ''"
                      :src="item.thumbnail"
                    />
                    <div class="w-60px h-60px flex justify-center items-center">
                      <el-text truncated>{{ item.title }}</el-text>
                    </div>
                    <div
                      v-if="selected_node_key == '本地文件' && show_del_local_file == item.id"
                      class="absolute w-160px h-160px left-0 top-0 opacity-80 bg-light-300 flex justify-center items-center"
                    >
                      <el-button type="danger" @click="onDelLocalFile(item)">删除</el-button>
                    </div>
                  </div>
                </el-tooltip>
              </div>
            </div>
          </el-scrollbar>
        </div>
      </div>
    </el-dialog>

    <!-- ✅ 新增：另存为对话框 -->
    <save-as-dialog
      v-model:visible="showSaveAsDialog"
      :current-satellite-id="satellite_id"
      :satellites="satelliteOptions"
      @confirm="handleSaveAsConfirm"
    />
  </div>
</template>
<script setup lang="ts">
import { computed, reactive, ref, onMounted, watch, provide } from 'vue';
import {
  ElInput,
  ElCollapse,
  ElCollapseItem,
  ElButton,
  ElScrollbar,
  ElImage,
  ElTooltip,
  ElText,
  ElDialog,
  ElCheckbox,
  ElDivider,
  ElTree,
  ElUpload,
  ElSelect,
  ElOption,
  ElTag,
  ElIcon,
  ElMessageBox,
  type UploadUserFile,
  ElMessage,
  type UploadFile
} from 'element-plus';
import { Document, CopyDocument, Setting } from '@element-plus/icons-vue';
import { useDark, useLocalStorage } from '@vueuse/core';
import type {
  ILeftAsideConfig,
  ILeftAsideConfigItem,
  ILeftAsideConfigItemPublic
} from '@/components/mt-edit/store/types';
import { globalStore } from '@/components/mt-edit/store/global';
import { blobToBase64 } from '@/components/mt-edit/utils';
import { getSatellites } from '@/api/satellites';
import SaveAsDialog from './SaveAsDialog.vue';

// ========== 类型定义 ==========
interface SatelliteInfo {
  satellite_id: string;
  name: string;
  orbit?: string;
  launch_time?: string;
  type?: string;
  status?: number;
}

type LeftAsideProps = {
  leftAsideConfig: ILeftAsideConfig;
};

// ========== Props ==========
const leftAsideProps = withDefaults(defineProps<LeftAsideProps>(), {
  leftAsideConfig: () => new Map<string, ILeftAsideConfigItem[]>()
});

// ========== 基础配置（保持原有） ==========
const isDark = useDark({
  selector: '#mt-edit'
});

const uploadRef = ref();
const treeRef = ref();
const disable_classify = useLocalStorage<string[]>('mt-disable-classify', []);
const local_file = useLocalStorage<ILeftAsideConfigItem[]>('mt-local-file', []);
leftAsideProps.leftAsideConfig.set('本地文件', local_file.value);

// ========== 响应式状态（保持原有） ==========
const is_show_tooltip: Record<string, boolean> = reactive({});
const active_names = ref([]);
const search_str = ref();
const manage_dialog_visiable = ref(false);
const up_img_list = ref<UploadUserFile[]>([]);
const show_del_local_file = ref<null | string>(null);
const selected_node_key = ref();

// ========== ✅ 新增：卫星相关状态 ==========
const satelliteOptions = ref<SatelliteInfo[]>([]);
const satellite_id = ref('');
const currentSatelliteName = computed(() => {
  const sat = satelliteOptions.value.find((s) => s.satellite_id === satellite_id.value);
  return sat?.name || '';
});

// 提供卫星ID给其他组件
provide('currentSatelliteId', satellite_id);

// ========== ✅ 新增：组态保存相关状态 ==========
const saving = ref(false);
const showSaveAsDialog = ref(false);
const lastSaveTime = ref<Date | null>(null);
const hasUnsavedChanges = ref(false);

// ========== ✅ 新增：组态 Store ==========
let topologyStore: any = null;

const initTopologyStore = async () => {
  try {
    const { useTopologyStore } = await import('@/stores/topology');
    topologyStore = useTopologyStore();

    // ✅ 设置组件库配置
    topologyStore.setLeftAsideConfig(leftAsideProps.leftAsideConfig);

    console.log('✅ 组态系统初始化成功');
  } catch (error) {
    console.error('❌ 组态系统初始化失败:', error);
  }
};

// ========== ✅ 新增：组态统计信息 ==========
const topologyStats = computed(() => {
  const doneJson = globalStore.done_json || [];
  if (doneJson.length === 0) return null;

  let componentCount = 0;
  let connectionCount = 0;

  doneJson.forEach((item: any) => {
    if (item.type === 'sys-line') {
      connectionCount++;
    } else {
      componentCount++;
    }
  });

  return { componentCount, connectionCount };
});

// ========== ✅ 新增：监听画布数据变化 ==========
watch(
  () => globalStore.done_json,
  () => {
    if (satellite_id.value && globalStore.done_json.length > 0) {
      hasUnsavedChanges.value = true;
    }
  },
  { deep: true }
);

// ========== ✅ 修正：获取卫星列表（使用原代码风格） ==========
const fetchSatellites = async () => {
  try {
    console.log('🚀 ========== 开始获取卫星列表 ==========');
    const response = await getSatellites();

    console.log('📦 API 响应:', response);

    // ✅ 使用原代码的正确写法
    if (response.data && response.data.code === 200) {
      const satellites = response.data.data || [];
      satelliteOptions.value = satellites;

      console.log(`✨ 成功加载 ${satellites.length} 个卫星`);

      if (satellites.length > 0) {
        ElMessage.success(`成功加载 ${satellites.length} 个卫星`);
        console.log('示例卫星数据:', satellites[0]);
      } else {
        ElMessage.warning('暂无卫星数据，请先添加卫星信息');
      }
    } else {
      throw new Error(response.data?.message || '返回数据格式错误');
    }
  } catch (error: any) {
    console.error('💥 获取卫星列表失败:', error);
    const errorMsg = error.response?.data?.message || error.message || '网络连接失败';
    ElMessage.error('获取卫星列表失败: ' + errorMsg);
    satelliteOptions.value = [];
  }
};

// ========== ✅ 新增：卫星切换处理 ==========
const handleSatelliteChange = async (value: string) => {
  console.log('🎯 选中卫星:', value);

  if (!value) {
    satellite_id.value = '';
    hasUnsavedChanges.value = false;
    globalStore.setGlobalStoreDoneJson([]);
    return;
  }

  // 检查未保存更改
  if (hasUnsavedChanges.value) {
    try {
      await ElMessageBox.confirm('当前有未保存的更改，切换卫星将丢失这些更改。是否继续？', '警告', {
        confirmButtonText: '继续切换',
        cancelButtonText: '取消',
        type: 'warning'
      });
    } catch {
      // 用户取消
      const currentId = topologyStore?.currentSatelliteId || '';
      satellite_id.value = currentId;
      return;
    }
  }

  // 初始化 store
  if (!topologyStore) {
    await initTopologyStore();
  }

  if (topologyStore) {
    topologyStore.setLeftAsideConfig(leftAsideProps.leftAsideConfig);
  }

  try {
    // 调用 selectSatellite 方法
    if (topologyStore?.selectSatellite) {
      await topologyStore.selectSatellite(value);
      hasUnsavedChanges.value = false;
    }
  } catch (error) {
    console.error('❌ 加载组态失败:', error);
    ElMessage.error('加载组态失败');
  }
};

// ========== ✅ 新增：保存到当前卫星 ==========
const handleSave = async () => {
  if (!satellite_id.value) {
    ElMessage.warning('请先选择卫星');
    return;
  }

  if (!topologyStore) {
    await initTopologyStore();
  }

  try {
    saving.value = true;

    const doneJson = globalStore.done_json || [];
    if (doneJson.length === 0) {
      try {
        await ElMessageBox.confirm('当前画布为空，确定保存空组态吗？', '提示', {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        });
      } catch {
        return;
      }
    }

    const success = await topologyStore.save();

    if (success) {
      lastSaveTime.value = new Date();
      hasUnsavedChanges.value = false;
      ElMessage.success('保存成功');
    }
  } catch (error: any) {
    console.error('❌ 保存失败:', error);
    if (error !== 'cancel') {
      ElMessage.error('保存失败: ' + (error.message || '未知错误'));
    }
  } finally {
    saving.value = false;
  }
};

// ========== ✅ 新增：另存为 ==========
const handleSaveAs = async () => {
  if (!satellite_id.value) {
    ElMessage.warning('请先选择卫星');
    return;
  }

  const doneJson = globalStore.done_json || [];
  if (doneJson.length === 0) {
    ElMessage.warning('画布为空，无法另存为');
    return;
  }

  showSaveAsDialog.value = true;
};

// ========== ✅ 新增：另存为确认 ==========
const handleSaveAsConfirm = () => {
  lastSaveTime.value = new Date();
  hasUnsavedChanges.value = false;
  showSaveAsDialog.value = false;
  ElMessage.success('另存为成功');
};

// ========== ✅ 新增：格式化保存时间 ==========
const formatSaveTime = (time: Date) => {
  const now = new Date();
  const diff = now.getTime() - time.getTime();
  const minutes = Math.floor(diff / 60000);

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}小时前`;

  return time.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// ========== 图库管理相关（保持原有） ==========
const classify_list = computed(() =>
  [...leftAsideProps.leftAsideConfig.keys()].map((m) => {
    return { label: m };
  })
);

const checked_keys = ref<string[]>(
  classify_list.value.filter((f) => !disable_classify.value.includes(f.label)).map((m) => m.label)
);

const check_all = computed({
  get: () => {
    return classify_list.value.length == checked_keys.value.length;
  },
  set: (val) => {
    if (val) {
      checked_keys.value = classify_list.value.map((m) => m.label);
    } else {
      checked_keys.value = [];
      treeRef.value?.setCheckedNodes([]);
    }
  }
});

const is_indeterminate = computed(() => {
  return checked_keys.value.length > 0 && checked_keys.value.length < classify_list.value.length;
});

const getOffset = (index: number) => {
  return index % 4 == 0 ? 40 : index % 4 == 3 ? 80 : index % 4 == 2 ? 120 : 160;
};

const getFilteritems = (
  arr: ILeftAsideConfigItemPublic[] | undefined
): ILeftAsideConfigItemPublic[] => {
  if (!arr) {
    return [];
  }
  if (search_str.value) {
    return arr.filter((f) => f.title.includes(search_str.value));
  }
  return arr;
};

// ✅ 修改：拖拽开始时检查是否选择了卫星
const onDragStart = (config_item_key: string, item_id: string) => {
  if (!satellite_id.value) {
    ElMessage.warning('请先选择卫星');
    return;
  }

  if (!config_item_key || !item_id) {
    console.error('拖拽初始化失败', config_item_key, item_id);
    return;
  }

  is_show_tooltip[`${config_item_key}${item_id}`] = false;
  globalStore.setIntention('create');
  globalStore.setCreateItemInfo({
    config_key: config_item_key,
    item_id
  });
};

const onManageClick = () => {
  manage_dialog_visiable.value = true;
};

const handleCheckChange = (data: { label: string }, checked: boolean, indeterminate: boolean) => {
  if (checked && !checked_keys.value.includes(data.label)) {
    checked_keys.value.push(data.label);
  } else if (!checked) {
    checked_keys.value = checked_keys.value.filter((f) => f !== data.label);
  }
  disable_classify.value = classify_list.value
    .filter((f) => !checked_keys.value.includes(f.label))
    .map((m) => m.label);
};

const onNodeClick = ({ label }: { label: string }) => {
  selected_node_key.value = label;
};

const onUpLoadChange = (e: UploadFile) => {
  if (!e.raw!.type.includes('image/')) {
    ElMessage.error('只能上传图片!');
    uploadRef.value.clearFiles();
    up_img_list.value = [];
    return false;
  } else if (e.raw!.size / 1024 / 1024 > 1) {
    ElMessage.error('不能上传超过1MB的图像!');
    uploadRef.value.clearFiles();
    up_img_list.value = [];
    return false;
  }
  blobToBase64(e.raw!).then((base64) => {
    const id = e.name.split('.')[0];
    const config: ILeftAsideConfigItem = {
      id: id,
      title: id,
      type: 'img',
      thumbnail: base64 as string,
      props: {},
      common_animations: {
        val: '',
        delay: 'delay-0s',
        speed: 'slow',
        repeat: 'infinite'
      }
    };
    const find_index = local_file.value.findIndex((f) => f.id == id);
    if (find_index != -1) {
      ElMessage.info('存在同名文件,已覆盖!');
      local_file.value.splice(find_index, 1);
    }
    local_file.value.push(config);
    leftAsideProps.leftAsideConfig.set('本地文件', local_file.value);
    uploadRef.value.clearFiles();
    up_img_list.value = [];
    selected_node_key.value = '本地文件';
    treeRef.value?.setCurrentKey('本地文件');
  });
};

const onDelLocalFile = ({ id }: ILeftAsideConfigItem) => {
  const find_index = local_file.value.findIndex((f) => f.id == id);
  if (find_index != -1) {
    local_file.value.splice(find_index, 1);
  }
  leftAsideProps.leftAsideConfig.set('本地文件', local_file.value);
};

// ========== 组件挂载时初始化 ==========
onMounted(() => {
  console.log('🎬 left-aside 组件已挂载');
  fetchSatellites();
  initTopologyStore();
});
</script>

<style scoped>
#mt-left-aside .el-collapse-item__header,
#mt-left-aside .el-collapse-item__wrap {
  background-color: transparent !important;
}

/* 底部操作区样式 */
.ct-border {
  border-top: 1px solid #e4e7ed;
}

/* 滚动条样式 */
:deep(.el-scrollbar__wrap) {
  overflow-x: hidden;
}

/* 按钮样式 */
.el-button + .el-button {
  margin-left: 0;
}
</style>
