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
	"configcenter/src/common/blog"
	"configcenter/src/common/http/rest"
	"configcenter/src/scene_server/admin_server/upgrader"
	"configcenter/src/storage/dal"
)

func init() {
	upgrader.RegisterUpgrade("y3.15.202612021500", upgrade)
}

func upgrade(kit *rest.Kit, db dal.Dal) error {
	blog.Infof("start re-execute y3.14.202611051456 for y3.15.202612021500")
	if err := addHostCloudHardwareFields(kit, db); err != nil {
		blog.Errorf("re-upgrade y3.14.202611051456 add host cloud hardware fields failed, err: %v", err)
		return err
	}
	blog.Infof("re-execute y3.14.202611051456 for y3.15.202612021500, add host cloud hardware fields success!")
	return nil
}
