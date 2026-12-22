<!--
 * Tencent is pleased to support the open source community by making 蓝鲸 available.
 * Copyright (C) 2017-2022 THL A29 Limited, a Tencent company. All rights reserved.
 * Licensed under the MIT License (the "License"); you may not use this file except
 * in compliance with the License. You may obtain a copy of the License at
 * http://opensource.org/licenses/MIT
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND,
 * either express or implied. See the License for the specific language governing permissions and
 * limitations under the License.
-->

<script lang="ts">
  import { computed, defineComponent, PropType, ref, nextTick } from 'vue'
  import { t } from '@/i18n'
  import PropertyFormElement from '@/components/ui/form/property-form-element.vue'
  import { PROPERTY_TYPES } from '@/dictionary/property-constants'

  interface IProperty {
    id: number,
    'bk_property_id': string,
    'bk_property_name': string,
    'bk_property_type': string,
    'bk_isapi': boolean,
    'bk_property_group': string
    'editable': boolean
    'ismultiple': boolean
  }

  export default defineComponent({
    components: {
      PropertyFormElement
    },
    props: {
      value: {
        type: [String, Number, Array, Boolean],
        default: ''
      },
      property: {
        type: Object as PropType<IProperty>,
        default: () => ({})
      },
      auth: Object,
      loading: Boolean,
      editState: {
        type: Object,
        default: () => ({})
      },
      actionActive: Boolean,
      mustRequired: {
        type: Boolean,
        default: null
      },
      formElementSize: String
    },
    setup(props, { emit }) {
      const propertyFormEl = ref(null)

      const isEditable = computed(() => props.property.editable && !props.property.bk_isapi)

      const uneditableTips = computed(() => {
        if (props.property?.editable === false) {
          return t('模板字段不可编辑详情提示')
        }
        return t('系统限定不可修改')
      })

      const isEditing = computed(() => props.property === props.editState.property)

      const formElementFontSize = computed(() => (props.formElementSize === 'small' ? 'normal' : 'medium'))

      const setEditState = (property: IProperty) => {
        if (!isEditable.value) {
          return
        }
        const value = (props.value === null || props.value === undefined) ? '' : props.value
        emit('update:editState', { value, property })
        nextTick(() => {
          const component = propertyFormEl.value.$refs[`component-${property.bk_property_id}`]
          component?.focus?.()
        })
      }

      const confirmEvents = computed(() => {
        const { bk_property_type: type } = props.property

        // 多选组织：勾选过程中不逐次保存，统一在点击空白处（失焦）时由 click-outside 触发一次保存
        if (type === PROPERTY_TYPES.ORGANIZATION && props.property.ismultiple) {
          return {}
        }

        let eventName = 'change'

        if (['singlechar'].includes(type)) {
          eventName = 'enter'
        }

        if (['list', 'enum', PROPERTY_TYPES.ENUMMULTI, PROPERTY_TYPES.ENUMQUOTE, PROPERTY_TYPES.ORGANIZATION].includes(type)) {
          eventName = 'on-selected'
        }

        if (['objuser', 'int', 'float'].includes(type)) {
          eventName = 'blur'
        }

        if (['time'].includes(type)) {
          eventName = 'confirm'
        }

        return { [eventName]: confirmEdit }
      })

      const confirmEdit = async () => {
        // 已退出编辑态时不再触发保存，避免编辑态重置后残留事件携带空值发起保存
        if (!isEditing.value) {
          return
        }

        const valid = await propertyFormEl.value?.$validator?.validate?.()

        if (!valid) {
          return
        }

        const changed = props.value !== props.editState.value
        emit('confirm', changed)
      }

      const clickOutSideMiddleware = (event) => {
        const path = event.composedPath ? event.composedPath() : event.path
        return !path?.some?.(node => node.className === 'bk-picker-panel-body-wrapper' || node.className === 'bk-select-dropdown-content')
      }

      const handleClickOutSide = () => {
        if (isEditing.value) {
          confirmEdit()
        }
      }

      return {
        isEditable,
        uneditableTips,
        isEditing,
        setEditState,
        handleClickOutSide,
        propertyFormEl,
        confirmEvents,
        formElementFontSize,
        clickOutSideMiddleware
      }
    }
  })
</script>

<template>
  <div :class="['editable-property']">
    <!-- 详情态 -->
    <cmdb-property-value
      v-if="!isEditing"
      :is-show-overflow-tips="true"
      :class="['property-value', { 'is-loading': loading }]"
      tag="div"
      :ref="`property-value-${property.bk_property_id}`"
      :value="value"
      :property="property">
    </cmdb-property-value>

    <!-- 非处理中（保存）状态 -->
    <template v-if="!loading">
      <!-- 显示编辑入口 -->
      <div class="property-actions" v-show="!isEditing">
        <cmdb-auth
          tag="i"
          :class="['icon-cc-edit-shape', 'property-edit-button', { disabled: !isEditable }]"
          :auth="auth"
          v-bk-tooltips="{
            disabled: isEditable,
            content: uneditableTips,
            placement: 'top'
          }"
          @click="setEditState(property)">
        </cmdb-auth>
        <slot name="more-action"></slot>
      </div>

      <!-- 编辑态，显示表单项 -->
      <div class="property-form" v-if="isEditing">
        <property-form-element ref="propertyFormEl"
          @click.stop
          v-click-outside="{
            handler: handleClickOutSide,
            middleware: clickOutSideMiddleware
          }"
          :must-required="mustRequired"
          :property="property"
          :size="formElementSize"
          :font-size="formElementFontSize"
          :events="confirmEvents"
          v-model="editState.value">
        </property-form-element>
      </div>
    </template>
  </div>
</template>

<style lang="scss" scoped>
  .editable-property {
    display: flex;
    align-items: center;

    &:hover,
    &.action-active {
      .property-actions {
        visibility: visible;
      }
    }

    .property-value {
      font-size: 12px;
      color: #313238;
      overflow: hidden;
      text-overflow: ellipsis;
      word-break: break-all;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;

      &.is-loading {
        font-size: 0;
        &:before {
          content: "";
          display: inline-block;
          width: 16px;
          height: 16px;
          margin: 2px 0;
          background-image: url("@/assets/images/icon/loading.svg");
        }
      }
    }

    .property-actions {
      display: flex;
      align-items: center;
      visibility: hidden; // 避免位移
      margin-left: 12px;
    }

    .property-form {
      width: 100%;
    }

    .property-edit-button {
      cursor: pointer;
      font-size: 16px;

      & + .property-edit-button {
        margin-left: 4px;
      }

      &:not(.disabled):hover {
        color: $primaryColor;
      }

      &.disabled {
        color: $textDisabledColor;
        cursor: not-allowed;
      }
    }
  }
</style>
