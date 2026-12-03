/*
 * Tencent is pleased to support the open source community by making
 * 蓝鲸智云 - 配置平台 (BlueKing - Configuration System) available.
 * Copyright (C) 2017 THL A29 Limited,
 * a Tencent company. All rights reserved.
 * Licensed under the MIT License (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at http://opensource.org/licenses/MIT
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on
 * an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND,
 * either express or implied. See the License for the
 * specific language governing permissions and limitations under the License.
 * We undertake not to change the open source license (MIT license) applicable
 * to the current version of the project delivered to anyone in the future.
 */

package y3_15_202612021500

import (
	"configcenter/pkg/tenant"
	tenanttmp "configcenter/pkg/types/tenant-template"
	"configcenter/src/common"
	"configcenter/src/common/blog"
	"configcenter/src/common/http/rest"
	"configcenter/src/common/metadata"
	"configcenter/src/scene_server/admin_server/upgrader/tools"
	"configcenter/src/storage/dal"
	"configcenter/src/storage/driver/mongodb"
)

func genHostCloudHardwareFields() []attribute {
	attrs := []attribute{
		{PropertyID: common.BKCloudHardwareProductNameField, PropertyName: "云硬件产品名称"},
		{PropertyID: common.BKCloudHardwareProductSerialField, PropertyName: "云硬件产品序列号"},
		{PropertyID: common.BKCloudHardwareProductUUIDField, PropertyName: "云硬件产品 UUID"},
		{PropertyID: common.BKCloudHardwareUUIDStatusField, PropertyName: "云硬件 UUID 状态"},
	}

	for i := range attrs {
		attrs[i].ObjectID = common.BKInnerObjIDHost
		attrs[i].IsEditable = true
		attrs[i].IsPre = true
		attrs[i].IsRequired = false
		attrs[i].IsOnly = false
		attrs[i].PropertyGroup = "auto"
		attrs[i].PropertyType = common.FieldTypeSingleChar
		attrs[i].Option = ""
		attrs[i].Creator = common.CCSystemOperatorUserName
		attrs[i].Placeholder = "可人工设置。若需自动发现，请在主机上安装GseAgent和采集器。"
		attrs[i].Time = tools.NewTime()
	}

	return attrs
}

func addHostCloudHardwareFields(kit *rest.Kit, db dal.Dal) error {
	insertOpt := &tools.InsertOptions{
		UniqueFields: []string{common.BKObjIDField, common.BKPropertyIDField, common.BKAppIDField},
		IDField:      []string{common.BKFieldID},
		IgnoreExists: true,
		AuditTypeField: &tools.AuditResType{
			AuditType:    metadata.ModelType,
			ResourceType: metadata.ModelAttributeRes,
		},
		AuditDataField: &tools.AuditDataField{
			BizIDField:   common.BKAppIDField,
			ResIDField:   common.BKFieldID,
			ResNameField: common.BKPropertyNameField,
		},
	}

	attrs := genHostCloudHardwareFields()

	err := tenant.ExecForAllTenants(func(tenantID string) error {
		tenantKit := kit.NewKit().WithTenant(tenantID)
		tenantDB := db.Shard(tenantKit.ShardOpts())

		cond := map[string]interface{}{
			common.BKObjIDField:         common.BKInnerObjIDHost,
			common.BKPropertyGroupField: "auto",
		}
		index := make(map[string]int64)
		if err := tenantDB.Table(common.BKTableNameObjAttDes).Find(cond).Fields(common.BKPropertyIndexField).
			Sort(common.BKPropertyIndexField+":-1").One(kit.Ctx, &index); err != nil && !mongodb.IsNotFoundError(err) {
			blog.Errorf("get property index failed, tenant: %s, err: %v", tenantID, err)
			return err
		}
		propertyIndex := index[common.BKPropertyIndexField]

		for _, attr := range attrs {
			propertyIndex++
			attr.PropertyIndex = propertyIndex
			_, err := tools.InsertData(tenantKit, tenantDB, common.BKTableNameObjAttDes, []interface{}{attr}, insertOpt)
			if err != nil {
				blog.Errorf("upsert host field %s for tenant %s failed, err: %v", attr.PropertyID, tenantID, err)
				return err
			}
		}
		return nil
	})
	if err != nil {
		return err
	}

	templates := make([]any, 0, len(attrs))
	for _, attr := range attrs {
		templates = append(templates, attr)
	}
	idOpt := &tools.IDOptions{ResNameField: common.BKPropertyNameField, RemoveKeys: []string{common.BKFieldID}}
	if err = tools.InsertTemplateData(kit, db.Shard(kit.ShardOpts()), templates, insertOpt, idOpt,
		tenanttmp.TemplateTypeObjAttribute); err != nil {
		blog.Errorf("insert host cloud hardware field templates failed, err: %v", err)
		return err
	}
	return nil
}

type attribute struct {
	BizID             int64       `bson:"bk_biz_id"`
	ID                int64       `bson:"id"`
	ObjectID          string      `bson:"bk_obj_id"`
	PropertyID        string      `bson:"bk_property_id"`
	PropertyName      string      `bson:"bk_property_name"`
	PropertyGroup     string      `bson:"bk_property_group"`
	PropertyGroupName string      `bson:"-"`
	PropertyIndex     int64       `bson:"bk_property_index"`
	Unit              string      `bson:"unit"`
	Placeholder       string      `bson:"placeholder"`
	IsEditable        bool        `bson:"editable"`
	IsPre             bool        `bson:"ispre"`
	IsRequired        bool        `bson:"isrequired"`
	IsReadOnly        bool        `bson:"isreadonly"`
	IsOnly            bool        `bson:"isonly"`
	IsHidden          bool        `bson:"is_hidden"`
	IsSystem          bool        `bson:"bk_issystem"`
	IsAPI             bool        `bson:"bk_isapi"`
	PropertyType      string      `bson:"bk_property_type"`
	Option            interface{} `bson:"option"`
	Default           interface{} `bson:"default"`
	IsMultiple        *bool       `bson:"ismultiple"`
	Description       string      `bson:"description"`
	TemplateID        int64       `bson:"bk_template_id"`
	Creator           string      `bson:"creator"`
	Time              *tools.Time `bson:",inline"`
}
