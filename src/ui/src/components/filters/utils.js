/*
 * Tencent is pleased to support the open source community by making 蓝鲸 available.
 * Copyright (C) 2017 Tencent. All rights reserved.
 * Licensed under the MIT License (the "License"); you may not use this file except
 * in compliance with the License. You may obtain a copy of the License at
 * http://opensource.org/licenses/MIT
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND,
 * either express or implied. See the License for the specific language governing permissions and
 * limitations under the License.
 */

import store from '@/store'
import i18n from '@/i18n'
import isIP from 'validator/es/lib/isIP'
import isInt from 'validator/es/lib/isInt'
import queryBuilderOperator, { QUERY_OPERATOR, QUERY_OPERATOR_SYMBOL } from '@/utils/query-builder-operator'
import isEmpty from 'lodash/isEmpty'
import { BUILTIN_MODELS } from '@/dictionary/model-constants'
import { CONTAINER_OBJECTS } from '@/dictionary/container'
import { PROPERTY_TYPES } from '@/dictionary/property-constants'
import { timeToZero } from '@/utils/tools'

const getModelById = store.getters['objectModelClassify/getModelById']
export function getLabel(property) {
  const model = getModelById(property.bk_obj_id) || {}
  return `${model.bk_obj_name} - ${property.bk_property_name}`
}

export function getBindProps(property) {
  if (!property) {
    return {}
  }
  const type = property.bk_property_type
  if (['list', 'enum', PROPERTY_TYPES.ENUMMULTI, PROPERTY_TYPES.ENUMQUOTE].includes(type)) {
    return {
      options: property.option || []
    }
  }
  if (type === 'objuser') {
    return {
      fastSelect: true
    }
  }
  return {}
}

export function getPlaceholder(property) {
  if (!property) {
    return ''
  }
  const selectTypes = ['list', 'enum', 'timezone', 'organization', 'date', 'time']
  if (selectTypes.includes(property.bk_property_type)) {
    return i18n.t('请选择xx', { name: property.bk_property_name })
  }
  return i18n.t('请输入xx', { name: property.bk_property_name })
}

/**
 * 获取对应字符类型的搜索操作符和初始值类型
 * @param {object} property 业务属性模型
 * @param {string} property.bk_property_type 业务属性类型，如 bk_biz_name
 * @param {object} defaultData 默认操作符和值类型
 * @param {string} defaultData.operator 默认操作符
 * @param {string} defaultData.value 默认值
 * @returns {object}
 */
export function getDefaultData(property, defaultData = { operator: QUERY_OPERATOR.IN, value: [] }) {
  const { EQ, RANGE, IN } = QUERY_OPERATOR
  const defaultMap = {
    singlechar: { operator: IN, value: [] },
    int: { operator: EQ, value: '' },
    float: { operator: EQ, value: '' },
    enum: { operator: IN, value: [] },
    date: { operator: RANGE, value: [] },
    time: { operator: RANGE, value: [] },
    longchar: { operator: IN, value: [] },
    objuser: { operator: IN, value: [] },
    timezone: { operator: IN, value: [] },
    bool: { operator: EQ, value: '' },
    list: { operator: IN, value: [] },
    organization: { operator: IN, value: [] },
    array: { operator: IN, value: [] },
    map: { operator: IN, value: [] },
    object: { operator: IN, value: [] }
  }

  return {
    operator: defaultData.operator,
    value: defaultData.value,
    ...defaultMap[property?.bk_property_type]
  }
}

export function getOperatorSideEffect(property, operator, value) {
  let effectValue = value
  if (operator === '$range') {
    effectValue = []
  } else if ([QUERY_OPERATOR.LIKE, QUERY_OPERATOR.CONTAINS, QUERY_OPERATOR.CONTAINS_CS].includes(operator)) {
    effectValue = Array.isArray(value) ? (value[0] || '') : value
  } else if (numberUseIn(property, operator)) {
    effectValue = Array.isArray(value) ? value : []
  } else {
    const defaultValue = this.getDefaultData(property).value
    const isTypeChanged = (Array.isArray(defaultValue)) !== (Array.isArray(value))
    effectValue = isTypeChanged ? defaultValue : value
  }
  return effectValue
}

// 数字类型兼容$in操作符
export function numberUseIn(property, operator) {
  return [PROPERTY_TYPES.INT, PROPERTY_TYPES.FLOAT].includes(property?.bk_property_type)
  && operator === QUERY_OPERATOR.IN
}

export function getSearchPropertyValueFieldName(property) {
  return `search-property-value-${property.id}`
}

export function getSearchPropertyValueValidateRules(property, operator) {
  const rules = []
  const numericTypes = [PROPERTY_TYPES.INT, PROPERTY_TYPES.FLOAT]
  if (numericTypes.includes(property.bk_property_type) && operator === QUERY_OPERATOR.RANGE) {
    rules.push('searchRangeOrder')
  }
  return rules.join('|')
}

export function convertValue(value, operator, property) {
  const { bk_property_type: type } = property
  let convertedValue = Array.isArray(value) ? value : [value]
  convertedValue = convertedValue.map((data) => {
    if ([
      'int',
      'foreignkey',
      'organization',
      'service-template',
      PROPERTY_TYPES.ENUMQUOTE
    ].includes(type)) {
      return parseInt(data, 10)
    }
    if (type === 'float') {
      return parseFloat(data, 10)
    }
    if (type === 'bool') {
      return data === 'true'
    }
    // 时间类型需要转换成0时区格式 (接口value用)
    if (type === PROPERTY_TYPES.TIME) {
      return timeToZero(data)
    }
    return data
  })
  if (['$in', '$nin', '$range'].includes(operator)) {
    return convertedValue
  }
  return convertedValue[0]
}

export function findProperty(id, properties, key) {
  const field = isInt(String(id)) ? 'id' : 'bk_property_id'

  // 先按默认的规则找
  let found = properties.find(property => property[field].toString() === id.toString())

  // 找不到同时指定了key则再根据key再找一次，此处已无从考究是何时添加了key参数，固添加此逻辑
  if (!found && key) {
    found = properties.find(property => property[key].toString() === id.toString())
  }

  return found
}

export function findPropertyByPropertyId(propertyId, properties, modelId) {
  if (modelId) {
    return properties.find(property => property.bk_obj_id === modelId && property.bk_property_id === propertyId)
  }
  return properties.find(property => property.bk_property_id === propertyId)
}

function createTimeCondition() {
  return { oper: 'and', rules: [] }
}
// eslint-disable-next-line no-useless-escape
const escapeCharRE = /([\*\.\?\+\$\^\[\]\(\)\{\}\|\\\/])/g
const needEscapeOperator = [QUERY_OPERATOR.CONTAINS, QUERY_OPERATOR.LIKE, QUERY_OPERATOR.CONTAINS_CS]
export function transformCondition(condition, properties, header) {
  const conditionMap = {
    host: [],
    module: [],
    set: [],
    biz: [],
    object: []
  }
  const timeCondition = {
    host: createTimeCondition(),
    module: createTimeCondition(),
    set: createTimeCondition(),
    biz: createTimeCondition(),
    object: createTimeCondition()
  }
  Object.keys(condition).forEach((id) => {
    const property = findProperty(id, properties, 'id')
    const { operator, value } = condition[id]
    if (value === null || value === undefined || !value.toString().length) return
    // 时间类型的字段需要上升一层单独处理 , 将时间戳转为日期格式
    if (property.bk_property_type === 'time') {
      const [start, end] = value
      timeCondition[property.bk_obj_id].rules.push({
        field: property.bk_property_id,
        start: timeToZero(start),
        end: timeToZero(end),
      })
      return
    }
    const submitCondition = conditionMap[property.bk_obj_id]
    if (operator === '$range') {
      const [start, end] = value
      submitCondition.push({
        field: property.bk_property_id,
        operator: '$gte',
        value: start
      }, {
        field: property.bk_property_id,
        operator: '$lte',
        value: end
      })
    } else {
      submitCondition.push({
        field: property.bk_property_id,
        operator: operator === QUERY_OPERATOR.CONTAINS ? operator.replace('$', '') : operator,
        value: needEscapeOperator.includes(operator) ? value.replace(escapeCharRE, '\\$1') : value
      })
    }
  })
  return Object.keys(conditionMap).map((modelId) => {
    const condition = {
      bk_obj_id: modelId,
      fields: header.filter(property => property.bk_obj_id === modelId).map(property => property.bk_property_id),
      condition: conditionMap[modelId]
    }
    if (timeCondition[modelId].rules.length) {
      condition.time_condition = timeCondition[modelId]
    }
    return condition
  })
}

export function transformGeneralModelCondition(condition, properties) {
  const conditionIds = Object.keys(condition)
  if (!conditionIds.length) {
    return
  }

  const conditions = { condition: 'AND', rules: [] }
  const timeCondition = { oper: 'and', rules: [] }

  for (let i = 0, id; id = conditionIds[i]; i++) {
    const property = findProperty(id, properties, 'id')
    if (!property) {
      continue
    }
    const { operator, value } = condition[id]

    // 忽略空值
    if (value === null || value === undefined || !value.toString().length) {
      continue
    }

    // 时间类型参数格式特殊处理
    if (property.bk_property_type === PROPERTY_TYPES.TIME) {
      const [start, end] = value
      timeCondition.rules.push({
        field: property.bk_property_id,
        start: timeToZero(start),
        end: timeToZero(end)
      })
      continue
    }

    // 日期类型参数格式特殊处理
    if (property.bk_property_type === 'date') {
      const [start, end] = value
      conditions.rules.push({
        field: property.bk_property_id,
        operator: 'datetime_greater_or_equal',
        value: start
      }, {
        field: property.bk_property_id,
        operator: 'datetime_less_or_equal',
        value: end
      })
      continue
    }

    // 操作符是区间的参数格式特殊处理
    if (operator === '$range') {
      const [start, end] = value
      conditions.rules.push({
        field: property.bk_property_id,
        operator: queryBuilderOperator('$gte'),
        value: start
      }, {
        field: property.bk_property_id,
        operator: queryBuilderOperator('$lte'),
        value: end
      })
      continue
    }

    if (property.bk_property_type === 'map') {
      const tags = {}
      value.forEach((val) => {
        const [k, v] = val.split('=')
        if (tags[k]) {
          tags[k].push(v)
        } else {
          tags[k] = [v]
        }
      })

      const rules = []
      for (const [key, vals] of Object.entries(tags)) {
        rules.push({
          field: key,
          operator: queryBuilderOperator(operator),
          value: vals
        })
      }

      conditions.rules.push({
        field: property.bk_property_id,
        operator: 'filter_object',
        value: {
          condition: 'OR',
          rules
        }
      })
      continue
    }

    conditions.rules.push({
      field: property.bk_property_id,
      operator: queryBuilderOperator(operator),
      value: needEscapeOperator.includes(operator) ? value.replace(escapeCharRE, '\\$1') : value
    })
  }

  return {
    conditions: conditions.rules.length ? conditions : undefined, // 使用 undefined 以在传递时自动忽略
    time_condition: timeCondition.rules.length ? timeCondition : undefined
  }
}

export function transformContainerCondition(condition, properties, header) {
  // hosts/kube/search 的 host_condition 与普通查主机 host 组同一套 ParseHostParams，
  // 操作符需保持 $eq/$in/$regex，不能走 query-builder 的 equal/in/contains。
  const hostGroup = transformCondition(condition, properties, header)
    .find(group => group.bk_obj_id === 'host')

  return {
    fields: header.map(property => property.bk_property_id),
    condition: hostGroup?.condition,
    time_condition: hostGroup?.time_condition
  }
}

export function transformContainerNodeCondition(condition, properties, header) {
  const params = transformGeneralModelCondition(condition, properties)

  // 容器节点属性暂时不会存在time_condition，所以这里只取conditions，之后如果存在，实现也会有变化
  return {
    fields: header.map(property => property.bk_property_id),
    filter: params?.conditions
  }
}

export function splitIP(raw) {
  const list = []
  raw.trim().split(/\n|;|；|,|，/)
    .forEach((text) => {
      const ip = text.trim()
      ip.length && list.push(ip)
    })
  return list
}

export function parseIP(list) {
  const IPv4List = []
  const IPv6List = []
  const IPv4WithCloudList = []
  const IPv6WithCloudList = []
  const assetList = []

  const cloudIdSet = new Set()

  list.forEach((text) => {
    if (isIP(text, 4)) {
      IPv4List.push(text)
      // 空表示省略没写的状态
      cloudIdSet.add('')
    } else if (isIP(text, 6)) {
      IPv6List.push(text)
      cloudIdSet.add('')
    } else {
      const matchedV4 = text.split(':')
      const matchedV6 = text.match(/^(-1|\d+):\[([0-9a-fA-F:.]+)\]$/)
      if (matchedV4.length === 2 && isInt(matchedV4[0]) && isIP(matchedV4[1], 4)) {
        const cloudId = Number(matchedV4[0])
        IPv4WithCloudList.push([cloudId, matchedV4[1], 0]) // 0表示不带中括号
        cloudIdSet.add(cloudId)
      } else if (matchedV6 && isIP(matchedV6[2])) {
        const cloudId = Number(matchedV6[1])
        const ip = matchedV6[2]
        if (isIP(ip, 4)) {
          IPv4WithCloudList.push([cloudId, ip, 1]) // 1表示带中括号
        } else {
          IPv6WithCloudList.push([cloudId, ip])
        }
        cloudIdSet.add(cloudId)
      } else {
        assetList.push(text.replace(/&lt/g, '<'))
      }
    }
  })

  return {
    IPv4List,
    IPv6List,
    IPv4WithCloudList,
    IPv6WithCloudList,
    assetList,
    cloudIdSet
  }
}

export function transformIP(raw) {
  const transformedIP = {
    data: {
      ipv4: [],
      ipv6: [],
      assetList: []
    },
    condition: null
  }
  const IPs = parseIP(splitIP(raw))

  transformedIP.data.ipv4 = IPs.IPv4List
  IPs.IPv4WithCloudList.forEach(([cloud, ip]) => transformedIP.data.ipv4.push(`${cloud}:[${ip}]`))

  transformedIP.data.ipv6 = IPs.IPv6List
  IPs.IPv6WithCloudList.forEach(([cloud, ip]) => transformedIP.data.ipv6.push(`${cloud}:[${ip}]`))

  transformedIP.data.assetList = IPs.assetList  // 没进到ipv4和ipv6原样返回，兼容ip模糊搜索

  return transformedIP
}

export function getOperatorSymbol(operator, symbolMap) {
  const data = symbolMap || QUERY_OPERATOR_SYMBOL
  return data[operator]
}

export function getDefaultIP() {
  return {
    text: '',
    inner: true,
    outer: true,
    exact: true
  }
}

export function defineProperty(definition) {
  return Object.assign({}, {
    id: null,
    bk_obj_id: null,
    bk_property_id: null,
    bk_property_name: null,
    bk_property_index: -1,
    bk_property_type: 'singlechar',
    isonly: true,
    ispre: true,
    bk_isapi: true,
    bk_issystem: true,
    isreadonly: true,
    editable: false,
    bk_property_group: 'default',
    is_custom: true
  }, definition)
}

export function definePropertyGroup(definition) {
  return Object.assign({}, {
    id: null,
    bk_biz_id: 0,
    bk_obj_id: null,
    bk_group_id: 'default',
    bk_group_index: -1,
    bk_group_name: '基础信息',
    bk_isdefault: true,
    is_collapse: false,
    ispre: false
  }, definition)
}

export function getUniqueProperties(preset, dynamic) {
  const unique = dynamic.filter(property => !preset.includes(property))
  const full = [...preset, ...unique]
  const ids = [...new Set(full.map(property => property?.id))]
  return ids.map(id => full.find(property => property?.id === id))
}

function getPropertyPriority(property) {
  let priority = property.bk_property_index ?? 0
  if (property.isonly) {
    priority = priority - 1
  }
  if (property.isrequired) {
    priority = priority - 1
  }
  return priority
}
export function getInitialProperties(properties) {
  // eslint-disable-next-line max-len
  return [...properties].sort((propertyA, propertyB) => getPropertyPriority(propertyA) - getPropertyPriority(propertyB)).slice(0, 6)
}

export function isEmptyCondition(value) {
  const isObject = typeof value === 'object'
  if (!isObject) return value === ''
  return isEmpty(value)
}

export function hasNormalTopoField(selected, condition) {
  const hasNormalTopoField = selected.some((prop) => {
    const hasValue = !isEmptyCondition(condition?.[prop.id]?.value)
    const normalTopoObjIds = [BUILTIN_MODELS.BUSINESS, BUILTIN_MODELS.SET, BUILTIN_MODELS.MODULE]
    return normalTopoObjIds.includes(prop.bk_obj_id) && hasValue
  })
  return hasNormalTopoField
}

export function hasNodeField(selected, condition) {
  const hasNodeField = selected.some((prop) => {
    const hasValue = !isEmptyCondition(condition?.[prop.id]?.value)
    return prop.bk_obj_id === CONTAINER_OBJECTS.NODE && hasValue
  })
  return hasNodeField
}

export function getSelectedHostIds(selected) {
  return selected.map(({ host }) => host.bk_host_id)
}

export default {
  getLabel,
  getPlaceholder,
  getBindProps,
  getDefaultData,
  getOperatorSideEffect,
  getSearchPropertyValueFieldName,
  getSearchPropertyValueValidateRules,
  convertValue,
  findProperty,
  findPropertyByPropertyId,
  transformCondition,
  transformIP,
  getOperatorSymbol,
  splitIP,
  getDefaultIP,
  parseIP,
  defineProperty,
  getUniqueProperties,
  getInitialProperties,
  transformGeneralModelCondition,
  transformContainerCondition,
  transformContainerNodeCondition,
  isEmptyCondition,
  hasNormalTopoField,
  hasNodeField,
  getSelectedHostIds,
  definePropertyGroup,
  numberUseIn
}
