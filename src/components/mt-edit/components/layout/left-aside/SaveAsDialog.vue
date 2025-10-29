<template>
  <el-dialog v-model="dialogVisible" title="另存为" width="500px" :close-on-click-modal="false">
    <el-form label-width="100px">
      <el-form-item label="源卫星">
        <el-tag type="info">
          {{ currentSatelliteId }}
          <span style="margin-left: 8px; color: #909399"> ({{ currentSatelliteName }}) </span>
        </el-tag>
      </el-form-item>

      <el-form-item label="目标卫星" required>
        <el-select
          v-model="targetSatelliteId"
          placeholder="请选择目标卫星"
          style="width: 100%"
          filterable
        >
          <!-- ✅ 使用 satellite_id -->
          <el-option
            v-for="sat in availableSatellites"
            :key="sat.satellite_id"
            :label="`${sat.satellite_id} - ${sat.name}`"
            :value="sat.satellite_id"
          />
        </el-select>
      </el-form-item>

      <el-alert title="说明" type="info" :closable="false" show-icon>
        <p>将当前组态的所有元素复制到目标卫星下</p>
        <p style="color: #f56c6c; margin-top: 8px">⚠️ 如果目标卫星已有组态，将会被覆盖</p>
      </el-alert>
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button
        type="primary"
        :disabled="!targetSatelliteId"
        :loading="saving"
        @click="handleConfirm"
      >
        确定另存
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useTopologyStore } from '@/stores/topology';

const props = defineProps({
  visible: Boolean,
  currentSatelliteId: String,
  satellites: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['update:visible', 'confirm']);
const topologyStore = useTopologyStore();

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
});

const targetSatelliteId = ref('');
const saving = ref(false);

// ✅ 使用 satellite_id
const availableSatellites = computed(() => {
  return props.satellites.filter((s) => s.satellite_id !== props.currentSatelliteId);
});

const currentSatelliteName = computed(() => {
  const sat = props.satellites.find((s) => s.satellite_id === props.currentSatelliteId);
  return sat?.name || '';
});

const handleConfirm = async () => {
  if (!targetSatelliteId.value) {
    ElMessage.warning('请选择目标卫星');
    return;
  }

  saving.value = true;
  try {
    const success = await topologyStore.saveAs(targetSatelliteId.value);
    if (success) {
      emit('confirm');
      dialogVisible.value = false;
    }
  } catch (error) {
    console.error('另存失败:', error);
  } finally {
    saving.value = false;
  }
};

// 重置
watch(dialogVisible, (val) => {
  if (val) {
    targetSatelliteId.value = '';
  }
});
</script>
