<!--
 * Tencent is pleased to support the open source community by making 蓝鲸 available.
 * Copyright (C) 2017 Tencent. All rights reserved.
 * Licensed under the MIT License (the "License"); you may not use this file except
 * in compliance with the License. You may obtain a copy of the License at
 * http://opensource.org/licenses/MIT
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND,
 * either express or implied. See the License for the specific language governing permissions and
 * limitations under the License.
-->

<script setup>
  import { computed, ref, watchEffect } from 'vue'
  import routerActions from '@/router/actions'
  import { BUILTIN_MODELS } from '@/dictionary/model-constants.js'
  import { getModelInstanceByIds, getModelInstanceDetailRoute } from '@/service/instance/common'
  import Loading from '@/components/loading/index.vue'
  import FlexTag from '@/components/ui/flex-tag'

  const props = defineProps({
    value: {
      type: [Array, String],
      default: () => ([])
    },
    property: {
      type: Object,
      default: () => ({})
    }
  })

  defineExpose({
    getCopyValue: () => tagList.value.join('\n') || '--'
  })

  const options = computed(() => props.property.option || [])
  const instIds = computed(() => (props.value || []).map(id => Number(id)))
  const modelId = computed(() => options.value?.[0]?.bk_obj_id)

  const list = ref([])
  const isLoading = ref(false)
  const isFallback = ref(false)
  const requestId = Symbol()
  let reqSeq = 0

  watchEffect(async () => {
    reqSeq += 1
    const currentSeq = reqSeq
    if (!instIds.value.length) {
      list.value = []
      isFallback.value = false
      isLoading.value = false
      return
    }

    isLoading.value = true
    try {
      const result = await getModelInstanceByIds(modelId.value, instIds.value, { requestId })
      if (currentSeq !== reqSeq) return
      list.value = result
      isFallback.value = false
    } catch (error) {
      if (currentSeq !== reqSeq) return
      if (modelId.value === BUILTIN_MODELS.HOST && error?.permission) {
        list.value = instIds.value.map(id => ({
          modelId: modelId.value,
          id,
          name: String(id)
        }))
        isFallback.value = true
      } else {
        list.value = []
        isFallback.value = false
      }
    } finally {
      if (currentSeq === reqSeq) {
        isLoading.value = false
      }
    }
  })

  const tagList = computed(() => list.value.map(item => item.name))

  const handleGoDetail = (index) => {
    if (isFallback.value) return
    const item = list.value[index]
    const route = getModelInstanceDetailRoute(item.modelId, item.id, item)
    routerActions.open(route)
  }
</script>

<template>
  <div class="enumquote-value">
    <loading :loading="isLoading">
      <div class="empty" v-if="!list.length">--</div>
      <flex-tag
        v-else
        :is-link-style="!isFallback"
        :is-text-style="isFallback"
        :list="tagList"
        @click="handleGoDetail">
      </flex-tag>
    </loading>
  </div>
</template>

<style lang="scss" scoped>
.enumquote-value {
  ::v-deep .loading {
    margin-top: 2px;
  }
}
</style>
